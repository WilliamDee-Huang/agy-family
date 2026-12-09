// Read-only scanner for native and frontend-hosted Antigravity conversation SQLite databases.
// Supports both Node.js built-in `node:sqlite` and a pluggable WASM reader (e.g. `sql.js`)
// so the VS Code / Antigravity Desktop Extension runs identically across macOS, Windows, and Linux.

import { createHash } from 'node:crypto';
import { readdirSync, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve, win32 } from 'node:path';
import { parseStepUsageMetadata } from './protobuf.mjs';
import { isHostedUsageSource } from './usage-sources.mjs';
import { readSqliteFileWithWal } from './wal.mjs';

// Version 5 records stable metadata fingerprints for recognizing migrated and forked steps.
export const SCAN_CACHE_VERSION = 5;

// Include completed (3), context-compacted/cleared (5), cancelled (6), and error-with-usage (7) turns.
// Antigravity transitions older completed turns from status=3 -> status=5 during automatic context
// compaction while keeping their exact billed usage metadata intact; excluding status=5 both drops
// historical usage and causes false bucket-rollback / odometer-shrink alarms.
const STEP_USAGE_SQL =
  'SELECT metadata FROM steps WHERE step_type = 15 AND status IN (3, 5, 6, 7) AND metadata IS NOT NULL';

export function defaultConversationRoots(home = homedir(), {
  platform = process.platform, env = home === homedir() ? process.env : {}, onDiscoveryError = () => {},
} = {}) {
  const roots = [
    { source: 'desktop', dir: join(home, '.gemini', 'antigravity', 'conversations') },
    { source: 'desktop', rootId: 'ide', dir: join(home, '.gemini', 'antigravity-ide', 'conversations') },
    { source: 'cli', dir: join(home, '.gemini', 'antigravity-cli', 'conversations') },
  ];

  // Enumerate one level of managed slots; unrelated application data is outside the scan.
  function addSlots(source, parent, suffix, slotPattern, prefix = '') {
    try {
      for (const slot of readdirSync(parent, { withFileTypes: true })) {
        if (slot.isDirectory() && slotPattern.test(slot.name)) {
          roots.push({ source, rootId: prefix + slot.name, dir: join(parent, slot.name, ...suffix, 'conversations') });
        }
      }
    } catch (err) {
      if (err.code !== 'ENOENT') onDiscoveryError(err);
    }
  }

  let orcaDir = env.ORCA_USER_DATA_PATH;
  if (!orcaDir) {
    if (platform === 'darwin') orcaDir = join(home, 'Library', 'Application Support', 'orca');
    if (platform === 'win32' && env.APPDATA) orcaDir = join(env.APPDATA, 'orca');
    if (platform === 'linux') orcaDir = join(env.XDG_CONFIG_HOME || join(home, '.config'), 'orca');
  }
  if (orcaDir) {
    addSlots('orca', join(orcaDir, 'agy-sessions'), [], /^[a-f0-9]{32}$/);
    // Orca stages per-chat slots under GEMINI_HOME/sessions when Windows drives differ.
    if (platform === 'win32') {
      const userHome = env.USERPROFILE || (env.HOMEDRIVE && env.HOMEPATH ? env.HOMEDRIVE + env.HOMEPATH : home);
      const geminiDir = join(userHome, '.gemini');
      // Orca-owned Gemini homes live inside orcaDir and are already on its volume.
      if (win32.isAbsolute(win32.relative(geminiDir, orcaDir))) {
        addSlots('orca', join(geminiDir, 'sessions'), [], /^[a-f0-9]{32}$/);
      }
    }
    // Shared ACP homes used by older Orca builds.
    for (const folder of ['antigravity-chat', 'antigravity-agy-chat']) {
      roots.push({ source: 'orca', rootId: folder, dir: join(orcaDir, folder, 'antigravity-acp', 'conversations') });
    }
  }
  const t3Home = env.T3CODE_HOME?.trim() || join(home, '.t3');
  for (const state of env.T3CODE_HOME?.trim() ? ['userdata'] : ['userdata', 'dev']) {
    addSlots('t3code', join(t3Home, state, 'providers', 'antigravity'), ['antigravity-acp'], /^[a-f0-9]{64}$/, state + '/');
  }
  // Standalone ACP servers (e.g. the ACP registry binary) share a store across editors.
  const defaultGemini = join(home, '.gemini');
  const configuredGemini = env.GEMINI_HOME?.replace(/^~(?=$|[\\/])/, () => home);
  for (const base of new Set([defaultGemini, configuredGemini].filter(Boolean))) {
    const dir = resolve(base, 'antigravity-acp', 'conversations');
    // A host can point GEMINI_HOME at its own managed profile.
    if (!roots.some((root) => resolve(root.dir) === dir)) {
      roots.push({ source: 'acp', rootId: base === defaultGemini ? 'default' : 'configured', dir });
    }
  }
  return roots;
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
          const rows = db.prepare(STEP_USAGE_SQL).all();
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
        const bytes = readSqliteFileWithWal(filePath);
        db = new SQL.Database(bytes);
        const res = db.exec(STEP_USAGE_SQL);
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

// Orca moves and forks native DBs, sometimes under a different filename. Preserve
// the original bucket source for copied rows and count each occurrence only once.
function reconcileOrcaSteps(files, previous) {
  if (!files.some((file) => file.source === 'orca')) return;
  const origin = new Map();
  const live = new Set();
  const legacy = new Map();
  function legacyCounter(file) {
    const counts = new Map();
    return (e) => {
      const key = JSON.stringify([file, e.ts, e.model, e.input, e.output, e.cacheRead, e.thinking]);
      const count = counts.get(key) || 0;
      counts.set(key, count + 1);
      return key + ':' + count;
    };
  }

  function visit(record, callback) {
    const repeats = new Map();
    record.entries.forEach((entry, index) => {
      const digest = record.fingerprints?.[index];
      const ordinal = repeats.get(digest) || 0;
      repeats.set(digest, ordinal + 1);
      callback(entry, digest ? digest + ':' + ordinal : null, index);
    });
  }

  // v3/v4 caches have only numeric counters. Use that fallback for a migration
  // with the same native database name, never to match unrelated DBs by totals.
  for (const [path, record] of Object.entries(previous)) {
    if (!Array.isArray(record?.entries)) continue;
    const oldKey = legacyCounter(basename(path));
    visit(record, (entry, key) => {
      if (entry.source !== 'desktop' && entry.source !== 'cli') return;
      if (key) origin.set(key, entry.source);
      else legacy.set(oldKey(entry), entry.source);
    });
  }
  for (const file of files) {
    if (!['desktop', 'cli'].includes(file.source)) continue;
    visit(file.record, (entry, key) => {
      if (key) {
        origin.set(key, entry.source);
        live.add(key);
      }
    });
  }
  if (legacy.size) {
    for (const file of files) {
      if (file.source !== 'orca') continue;
      const oldKey = legacyCounter(file.file);
      visit(file.record, (entry, key) => {
        const source = legacy.get(oldKey(entry));
        if (source && key && !origin.has(key)) origin.set(key, source);
      });
    }
  }
  for (const file of files) {
    if (file.source !== 'orca') continue;
    const counted = [];
    visit(file.record, (entry, key, index) => {
      const source = origin.get(key) || entry.source;
      const attributed = source === entry.source ? entry : { ...entry, source };
      file.record.entries[index] = attributed;
      if (key && live.has(key)) return;
      if (key) live.add(key);
      counted.push(attributed);
    });
    file.counted = counted;
  }
}

export async function scanLocalUsage({
  home = homedir(),
  roots = null,
  sourceFilter = 'all',
  reader = null,
  fileCache = null,
  expectedEmailHash = '',
  forceRead = false,
} = {}) {
  const activeReader = reader || (await createNodeSqliteReader());
  if (!activeReader) {
    return {
      supported: false,
      complete: false,
      reader: null,
      entries: [],
      scannedDbs: 0,
      cachedDbs: 0,
      nextCache: fileCache || {},
    };
  }

  let complete = true;
  let hostedDiscoverySkipped = false;
  function onDiscoveryError() {
    if (expectedEmailHash) hostedDiscoverySkipped = true;
    else complete = false;
  }
  const targetRoots = (roots || defaultConversationRoots(home, { onDiscoveryError })).filter(
    (r) => sourceFilter === 'all' || r.source === sourceFilter,
  );

  const prevCache = fileCache && typeof fileCache === 'object' ? fileCache : {};
  const nextCache = {};
  const entries = [];
  const filesRead = [];
  const fileSummaries = [];
  let scannedDbs = 0;
  let cachedDbs = 0;
  let totalDbFiles = 0;
  let readableRoots = 0;
  let skippedHostedDbs = 0;

  const recordFileSummary = (source, file, list, rootId = '') => {
    if (!Array.isArray(list) || list.length === 0) return;
    let tokens = 0;
    let lastTsMs = 0;
    for (const item of list) {
      tokens += (Number(item.input) || 0) + (Number(item.output) || 0) + (Number(item.cacheRead) || 0);
      const ts = Number(item.ts) || 0;
      if (ts > lastTsMs) lastTsMs = ts;
    }
    fileSummaries.push({ source, ...(rootId ? { rootId } : {}), file, steps: list.length, tokens, lastTsMs });
  };

  const seenDirs = new Set();
  for (const { source, dir, rootId = '' } of targetRoots) {
    let filenames = [];
    try {
      const directory = statSync(dir, { bigint: true });
      const identity = directory.ino ? directory.dev + ':' + directory.ino : realpathSync.native(dir);
      if (seenDirs.has(identity)) continue;
      seenDirs.add(identity);
      const files = readdirSync(dir, { withFileTypes: true });
      const names = new Set(files.map((file) => file.name));
      for (const file of files) {
        if (!file.name.endsWith('.db')) continue;
        if (isHostedUsageSource(source) && !file.isFile()) continue;
        // A staged Orca migration still has its original database in another root.
        if (source === 'orca' && names.has(file.name + '.migrating')) continue;
        filenames.push(file.name);
      }
      readableRoots++;
    } catch (err) {
      if (err.code !== 'ENOENT') {
        if (expectedEmailHash && isHostedUsageSource(source)) hostedDiscoverySkipped = true;
        else complete = false;
      }
      continue;
    }
    // Hosted sessions can switch accounts without changing the DB. Current login is
    // insufficient to attribute historical steps, including cached ones, to a bound account.
    if (expectedEmailHash && isHostedUsageSource(source)) {
      skippedHostedDbs += filenames.length;
      continue;
    }
    totalDbFiles += filenames.length;

    for (const file of filenames) {
      const fullPath = join(dir, file);
      let stat;
      try {
        stat = statSync(fullPath);
      } catch {
        complete = false;
        continue;
      }

      let walMtimeMs = 0;
      let walSize = 0;
      const walPath = `${fullPath}-wal`;
      try {
        const wStat = statSync(walPath);
        walMtimeMs = wStat.mtimeMs;
        walSize = wStat.size;
      } catch (err) {
        if (err.code !== 'ENOENT') complete = false;
      }

      const cached = prevCache[fullPath];
      if (
        !forceRead && cached &&
        cached.v === SCAN_CACHE_VERSION &&
        cached.mtimeMs === stat.mtimeMs &&
        cached.size === stat.size &&
        (cached.walMtimeMs ?? 0) === walMtimeMs &&
        (cached.walSize ?? 0) === walSize &&
        Array.isArray(cached.entries)
      ) {
        const record = source === 'orca' ? { ...cached, entries: [...cached.entries] } : cached;
        nextCache[fullPath] = record;
        cachedDbs += 1;
        filesRead.push({ source, file, rootId, record });
        continue;
      }

      const dbEntries = [];
      const fingerprints = [];
      let readOk = false;
      try {
        const blobs = activeReader.readStepMetadata(fullPath);
        scannedDbs += 1;
        readOk = true;
        for (const blob of blobs) {
          const parsed = parseStepUsageMetadata(blob, { source, onUnreadable: () => { readOk = false; complete = false; } });
          if (parsed) {
            dbEntries.push(parsed);
            if (source === 'orca' || source === 'cli' || source === 'desktop') {
              fingerprints.push(createHash('sha256').update(blob).digest('hex'));
            }
          }
        }
      } catch {
        complete = false;
        // Skip locked, partial, or non-conversation DB files safely; keep prior cached entries if any.
        if (cached && Array.isArray(cached.entries) && (cached.v === SCAN_CACHE_VERSION ||
            cached.entries.every((item) => item?.source === source))) {
          const record = { ...cached, entries: [...cached.entries] };
          nextCache[fullPath] = record;
          filesRead.push({ source, file, rootId, record });
          continue;
        }
      }

      const record = { v: SCAN_CACHE_VERSION, mtimeMs: stat.mtimeMs, size: stat.size,
        walMtimeMs, walSize, entries: dbEntries, ...(fingerprints.length ? { fingerprints } : {}) };
      if (readOk) nextCache[fullPath] = record;
      filesRead.push({ source, file, rootId, record });
    }
  }

  reconcileOrcaSteps(filesRead, prevCache);
  for (const { source, file, rootId, record, counted } of filesRead) {
    const list = counted || record.entries;
    for (const entry of list) entries.push(entry);
    recordFileSummary(source, file, list, rootId);
  }

  let allTimeTokens = 0;
  for (const e of entries) {
    allTimeTokens += (Number(e.input) || 0) + (Number(e.output) || 0) + (Number(e.cacheRead) || 0);
  }

  return {
    supported: true,
    readFailed: !complete,
    complete: complete && !hostedDiscoverySkipped && skippedHostedDbs === 0 && readableRoots > 0 && sourceFilter === 'all',
    skippedHostedDbs,
    reader: activeReader.name,
    entries,
    scannedDbs,
    cachedDbs,
    odometer: {
      dbFiles: totalDbFiles,
      allTimeSteps: entries.length,
      allTimeTokens,
    },
    fileSummaries,
    nextCache,
  };
}
