#!/usr/bin/env node
// Zero-dependency CLI client & self-host launcher for agy-family.

import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import {
  buildSyncPayload,
  decodeInviteInput,
  deriveAnonymousDeviceId,
  fetchBoardSummary,
  pushSyncPayload,
} from '../../core/src/index.mjs';
import { startNodeServer } from '../../server-node/src/server.mjs';

const CLI_VERSION = '0.2.1';

function configBaseDir(home = homedir()) {
  return join(home, '.config', 'agy-family');
}

function clientConfigPath(home = homedir()) {
  return join(configBaseDir(home), 'client.json');
}

function lastPayloadPath(home = homedir()) {
  return join(configBaseDir(home), 'last-payload.json');
}

function scanCachePath(home = homedir()) {
  return join(configBaseDir(home), 'scan-cache.json');
}

function syncedHashesPath(home = homedir()) {
  return join(configBaseDir(home), 'synced-hashes.json');
}

function writePrivateJson(filePath, obj) {
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, JSON.stringify(obj, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
  try {
    chmodSync(filePath, 0o600);
  } catch {
    // Ignore on platforms without POSIX chmod.
  }
}

function readJsonSafe(filePath) {
  try {
    if (!existsSync(filePath)) return null;
    return JSON.parse(readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function getOrCreateClientConfig(home = homedir()) {
  const existing = readJsonSafe(clientConfigPath(home));
  if (existing && typeof existing === 'object') return existing;
  return { deviceId: deriveAnonymousDeviceId() };
}

function printHelp() {
  console.log(`agy-family v${CLI_VERSION} — Transparent Antigravity Family Usage Board & Fair-Use Guardrail

Usage:
  agy-family join <agyfam://join?...>                 Join a family board with your personal invite code
  agy-family sync [--dry-run] [--watch] [--full]      Sync local Desktop + CLI numeric usage (delta by default)
  agy-family audit                                    Inspect the exact last transmitted JSON payload
  agy-family status [--period today|7d|cycle|30d]     View your cap status and family leaderboard
  agy-family leave                                    Disconnect this device and delete local invite token
  agy-family serve [--port 8787] [--db path]          Start the self-hosted Node + SQLite server locally

Privacy guarantee:
  Only read-only numeric SQLite metadata (hour bucket, model, token counts, est. USD) is scanned.
  Prompts, replies, code, file paths, and Google credentials are NEVER read or uploaded.`);
}

async function runSyncOnce({ cfg, dryRun = false, fullSync = false, lookbackDays = 31, home = homedir() }) {
  const cache = fullSync ? null : readJsonSafe(scanCachePath(home));
  const prevHashes = dryRun || fullSync ? null : readJsonSafe(syncedHashesPath(home));
  const { payload, scan, nextSyncedHashes, stats } = await buildSyncPayload({
    deviceId: cfg.deviceId || deriveAnonymousDeviceId(),
    clientKind: 'cli',
    clientVersion: CLI_VERSION,
    home,
    fileCache: cache,
    syncedHashes: prevHashes,
    fullSync: dryRun || fullSync,
    lookbackDays,
  });

  if (!scan.supported) {
    throw new Error('Local SQLite reader unavailable. Please use Node.js >= 22.13 or the Antigravity IDE extension.');
  }

  writePrivateJson(scanCachePath(home), scan.nextCache);

  if (dryRun) {
    console.log(JSON.stringify(payload, null, 2));
    console.error(
      `\n[dry-run] Scanned ${scan.scannedDbs} updated + ${scan.cachedDbs} cached DBs -> ${payload.buckets.length} hourly buckets (nothing sent).`,
    );
    return null;
  }

  if (!cfg.url || !cfg.token) {
    throw new Error('Not joined to any family board yet. Run: agy-family join <agyfam://join?...>');
  }

  writePrivateJson(lastPayloadPath(home), payload);
  const res = await pushSyncPayload({ url: cfg.url, token: cfg.token, payload });
  writePrivateJson(syncedHashesPath(home), nextSyncedHashes);

  const m = res.member || {};
  console.log(
    `✓ Synced ${res.acceptedBuckets}/${stats.totalBuckets} buckets (${payload.syncMode}) as "${m.name || cfg.memberName || 'member'}" ` +
      `· Today $${Number(m.dailyUsedUsd || 0).toFixed(2)} / $${Number(m.dailyCapUsd || 0).toFixed(2)} (${m.dailyPct ?? 0}%) ` +
      `· Pool $${Number(res.pool?.todayUsd || 0).toFixed(2)}`,
  );
  if (m.capStatus === 'over') {
    console.warn(
      `⚠ Agreed ${m.capReason || 'fair-use'} cap reached (daily ${m.dailyPct}% / weekly ${m.weeklyPct}% / cycle ${m.cyclePct}%).`,
    );
  } else if (m.capStatus === 'warn') {
    console.warn(
      `! Approaching agreed ${m.capReason || 'fair-use'} cap (daily ${m.dailyPct}% / weekly ${m.weeklyPct}% / cycle ${m.cyclePct}%).`,
    );
  }
  return res;
}

async function main() {
  const args = process.argv.slice(2);
  const cmd = args[0] || 'help';

  if (cmd === 'help' || cmd === '--help' || cmd === '-h') {
    printHelp();
    return;
  }

  if (cmd === '--version' || cmd === '-v') {
    console.log(CLI_VERSION);
    return;
  }

  if (cmd === 'join') {
    const raw = args.slice(1).join(' ').trim();
    if (!raw) {
      console.error('Usage: agy-family join <agyfam://join?...>');
      process.exit(1);
    }
    const parsed = decodeInviteInput(raw);
    const prev = getOrCreateClientConfig();
    const next = {
      deviceId: prev.deviceId || deriveAnonymousDeviceId(),
      url: parsed.url,
      token: parsed.token,
      memberName: parsed.memberName || prev.memberName || '',
      boardTitle: parsed.boardTitle || prev.boardTitle || '',
      ...(parsed.viewKey ? { viewKey: parsed.viewKey } : {}),
      joinedAt: Date.now(),
    };
    writePrivateJson(clientConfigPath(), next);
    rmSync(syncedHashesPath(), { force: true });
    console.log(`✓ Saved invite for "${next.memberName || 'member'}" -> ${next.url}`);
    await runSyncOnce({ cfg: next, dryRun: false, fullSync: true });
    return;
  }

  if (cmd === 'sync') {
    const dryRun = args.includes('--dry-run');
    const watch = args.includes('--watch');
    const fullSync = args.includes('--full');
    const daysIdx = args.indexOf('--days');
    const lookbackDays = daysIdx >= 0 ? Number(args[daysIdx + 1]) || 31 : 31;
    const intervalIdx = args.indexOf('--interval');
    const intervalSec = Math.max(30, intervalIdx >= 0 ? Number(args[intervalIdx + 1]) || 180 : 180);

    const cfg = getOrCreateClientConfig();
    await runSyncOnce({ cfg, dryRun, fullSync, lookbackDays });
    if (watch && !dryRun) {
      console.log(`Watching local usage every ${intervalSec}s with delta sync (Ctrl+C to stop)...`);
      setInterval(() => {
        runSyncOnce({ cfg, dryRun: false, fullSync: false, lookbackDays }).catch((err) => {
          console.error(`Sync error: ${err.message}`);
        });
      }, intervalSec * 1000);
    }
    return;
  }

  if (cmd === 'audit') {
    const last = readJsonSafe(lastPayloadPath());
    if (!last) {
      console.log('No payload has been synced from this device yet. Run "agy-family sync --dry-run" to preview.');
      return;
    }
    console.log(JSON.stringify(last, null, 2));
    return;
  }

  if (cmd === 'status') {
    const cfg = getOrCreateClientConfig();
    if (!cfg.url) {
      console.error('Not joined to any family board yet. Run: agy-family join <agyfam://join?...>');
      process.exit(1);
    }
    const pIdx = args.indexOf('--period');
    const period = pIdx >= 0 ? args[pIdx + 1] || 'today' : 'today';
    const kIdx = args.indexOf('--view-key');
    const viewKey = kIdx >= 0 ? args[kIdx + 1] || '' : cfg.viewKey || '';
    const board = await fetchBoardSummary({ url: cfg.url, viewKey, period });
    console.log(
      `${board.boardTitle} (${board.period}) — Total $${board.summary.totalUsd.toFixed(2)} · Online ${board.summary.onlineCount}/${board.summary.memberCount}`,
    );
    for (const m of board.members || []) {
      const flag = m.capStatus === 'over' ? ' [OVER]' : m.capStatus === 'warn' ? ' [WARN]' : '';
      console.log(
        `  ${m.name.padEnd(16)} $${m.usedUsd.toFixed(2).padStart(7)} / $${m.capUsd.toFixed(2).padEnd(7)} (${String(m.capPct).padStart(5)}%)  ${m.online ? 'online' : 'offline'}${flag}`,
      );
    }
    return;
  }

  if (cmd === 'leave') {
    rmSync(clientConfigPath(), { force: true });
    rmSync(syncedHashesPath(), { force: true });
    console.log('✓ Disconnected from family board and removed local invite token.');
    return;
  }

  if (cmd === 'serve') {
    const portIdx = args.indexOf('--port');
    const dbIdx = args.indexOf('--db');
    const keyIdx = args.indexOf('--admin-key');
    const inst = await startNodeServer({
      ...(portIdx >= 0 ? { port: Number(args[portIdx + 1]) } : {}),
      ...(dbIdx >= 0 ? { dbPath: args[dbIdx + 1] } : {}),
      ...(keyIdx >= 0 ? { adminKey: args[keyIdx + 1] } : {}),
    });
    console.log(`agy-family server listening on http://${inst.host}:${inst.port}`);
    if (inst.generatedAdminKey) {
      console.log(`Admin Key: ${inst.adminKey}`);
    }
    return;
  }

  console.error(`Unknown command: ${cmd}`);
  printHelp();
  process.exit(1);
}

main().catch((err) => {
  console.error(`Error: ${err?.message || err}`);
  process.exit(1);
});
