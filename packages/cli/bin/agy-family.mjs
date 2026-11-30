#!/usr/bin/env node
// Zero-dependency unified CLI client, Antigravity /family Hook host, and self-host launcher for agy-family.

const _origEmitWarning = process.emitWarning;
process.emitWarning = function (warning, ...args) {
  const msg = typeof warning === 'string' ? warning : warning?.message || '';
  const type = typeof args[0] === 'string' ? args[0] : warning?.name || '';
  if (type === 'ExperimentalWarning' && /sqlite/i.test(msg)) return;
  return _origEmitWarning.call(this, warning, ...args);
};

import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildSyncPayload,
  decodeInviteInput,
  extractEmailFromHookPayload,
  fetchBoardSummary,
  getOrCreateSharedDeviceId,
  hashEmailSha256,
  pushSyncPayload,
  readLocalPricingSources,
  syncLocalPricingCache,
  writeActiveAccountCache,
} from '../../core/src/index.mjs';
import { startNodeServer } from '../../server-node/src/server.mjs';
import {
  handlePreInvocation,
  handleStop,
  inspectAntigravityIntegration,
  inspectBackgroundDaemon,
  installAntigravityIntegration,
  installBackgroundDaemon,
  uninstallAntigravityIntegration,
  uninstallBackgroundDaemon,
} from '../src/hook.mjs';

const CLI_VERSION = '0.2.7';
const THIS_CLI_PATH = fileURLToPath(import.meta.url);

function configBaseDir(home = homedir()) {
  return join(home, '.config', 'agy-family');
}

function clientConfigPath(home = homedir()) {
  return join(configBaseDir(home), 'client.json');
}

function lastPayloadPath(home = homedir()) {
  return join(configBaseDir(home), 'last-payload.json');
}

function lastResultPath(home = homedir()) {
  return join(configBaseDir(home), 'last-result.json');
}

function scanCachePath(home = homedir()) {
  return join(configBaseDir(home), 'scan-cache.json');
}

function syncedHashesPath(home = homedir()) {
  return join(configBaseDir(home), 'synced-hashes.json');
}

function accountLedgerPath(home = homedir()) {
  return join(configBaseDir(home), 'account-ledger.json');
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
  const sharedDeviceId = getOrCreateSharedDeviceId({ home, fallbackId: existing?.deviceId || '' });
  if (existing && typeof existing === 'object') {
    return { ...existing, deviceId: sharedDeviceId };
  }
  return { deviceId: sharedDeviceId };
}

function printHelp() {
  console.log(`agy-family v${CLI_VERSION} — Google Family Group Transparent Usage Board & /family Hook CLI

Usage:
  agy-family join <agyfam://join?...> [--no-hook] [--daemon]
                                                Join a Google Family Group board & enable /family in IDE + CLI
  agy-family sync [--dry-run] [--watch] [--full] [--quiet]
                                                Sync local Desktop IDE + CLI numeric usage (delta by default)
  agy-family status [--period today|7d|cycle|30d]
                                                View your cap progress and family leaderboard
  agy-family audit                              Inspect the exact last transmitted JSON payload
  agy-family pricing [sync]                     View or sync 3-tier model pricing cache (models.dev / litellm)
  agy-family hook [on|off|status]               Manage Antigravity IDE + CLI /family command & Stop auto-sync hook
  agy-family daemon [install|uninstall|status]  Manage background 5-minute OS heartbeat (macOS launchd / Linux cron)
  agy-family leave                              Disconnect this device and delete local invite token
  agy-family uninstall                          Remove hook, /family skill, OS daemon, and local credentials
  agy-family serve [--port 8787] [--db path]    Start the self-hosted Node + SQLite server locally

Privacy guarantee:
  Only read-only numeric SQLite metadata (hour bucket, model, token counts, est. USD) is scanned.
  Prompts, replies, code, file paths, and Google credentials are NEVER read or uploaded.`);
}

async function runSyncOnce({ cfg, dryRun = false, fullSync = false, quiet = false, lookbackDays = 31, home = homedir() }) {
  const cache = fullSync ? null : readJsonSafe(scanCachePath(home));
  const prevHashes = dryRun || fullSync ? null : readJsonSafe(syncedHashesPath(home));
  const prevLedger = readJsonSafe(accountLedgerPath(home));
  const deviceId = getOrCreateSharedDeviceId({ home, fallbackId: cfg.deviceId || '' });

  const { payload, scan, nextSyncedHashes, nextAccountLedger, stats } = await buildSyncPayload({
    deviceId,
    clientKind: 'cli',
    clientVersion: CLI_VERSION,
    home,
    fileCache: cache,
    syncedHashes: prevHashes,
    expectedEmailHash: cfg.expectedEmailHash || '',
    accountLedger: prevLedger,
    fullSync: dryRun || fullSync,
    lookbackDays,
  });

  if (!scan.supported) {
    throw new Error('Local SQLite reader unavailable. Please use Node.js >= 22.13.');
  }

  writePrivateJson(scanCachePath(home), scan.nextCache);

  if (dryRun) {
    console.log(JSON.stringify(payload, null, 2));
    console.error(
      `\n[dry-run] Scanned ${scan.scannedDbs} updated + ${scan.cachedDbs} cached DBs -> ${payload.buckets.length} hourly buckets (account: ${stats.accountStatus}, nothing sent).`,
    );
    return null;
  }

  if (!cfg.url || !cfg.token) {
    throw new Error('Not joined to any family group yet. Run: agy-family join <agyfam://join?...>');
  }

  if (nextAccountLedger) {
    writePrivateJson(accountLedgerPath(home), nextAccountLedger);
  }
  writePrivateJson(lastPayloadPath(home), payload);
  const res = await pushSyncPayload({ url: cfg.url, token: cfg.token, payload });
  writePrivateJson(syncedHashesPath(home), nextSyncedHashes);
  writePrivateJson(lastResultPath(home), res);
  syncLocalPricingCache({ home, force: false }).catch(() => {});

  if (res?.member) {
    const serverExpected = res.member.expectedEmailHash || '';
    if (
      (res.member.id && cfg.memberId !== res.member.id) ||
      (res.member.expectedEmailHash !== undefined && (cfg.expectedEmailHash || '') !== serverExpected)
    ) {
      const updatedCfg = {
        ...cfg,
        deviceId,
        memberId: res.member.id || cfg.memberId,
        memberName: res.member.name || cfg.memberName || '',
        expectedEmailHash: serverExpected,
      };
      writePrivateJson(clientConfigPath(home), updatedCfg);
      cfg.memberId = updatedCfg.memberId;
      cfg.memberName = updatedCfg.memberName;
      cfg.expectedEmailHash = updatedCfg.expectedEmailHash;
    }
  }

  if (!quiet) {
    const m = res.member || {};
    if (res.pausedByAccountMismatch || m.accountStatus === 'mismatch') {
      console.log(
        `⏸ Paused sync as "${m.name || cfg.memberName || 'member'}": active Google account does not match your bound family email (non-family usage excluded).`,
      );
      return res;
    }
    const acctNote = m.accountStatus === 'verified' ? ' [✓ family account]' : '';
    console.log(
      `✓ Synced ${res.acceptedBuckets}/${stats.totalBuckets} buckets (${payload.syncMode}) as "${m.name || cfg.memberName || 'member'}"${acctNote} ` +
        `· Today share ${m.sharePct ?? 0}% (quota ${m.quotaPct ?? 100}% · ref $${Number(m.dailyUsedUsd || 0).toFixed(2)})`,
    );
    if (m.quotaStatus === 'over') {
      console.warn(
        `⚠ Usage share (${m.sharePct ?? 0}%) is above allocated family quota (${m.quotaPct ?? 100}%).`,
      );
    } else if (m.quotaStatus === 'warn') {
      console.warn(
        `! Usage share (${m.sharePct ?? 0}%) is approaching/exceeding allocated family quota (${m.quotaPct ?? 100}%).`,
      );
    }
  }
  return res;
}

async function runHookCommand(eventArg) {
  try {
    let raw = '';
    for await (const chunk of process.stdin) {
      raw += chunk;
    }
    const trimmed = raw.trim();
    const payload = trimmed ? JSON.parse(trimmed) : {};

    if (eventArg === 'pre-invocation') {
      const response = await handlePreInvocation(payload, { home: homedir() });
      process.stdout.write(JSON.stringify(response || {}));
      return;
    }
    if (eventArg === 'stop') {
      const hookEmail = extractEmailFromHookPayload(payload);
      if (hookEmail) {
        const h = hashEmailSha256(hookEmail);
        if (h) writeActiveAccountCache(h, { home: homedir(), slot: 'cli', source: 'hook' });
      }
      const response = handleStop({
        home: homedir(),
        executable: process.execPath,
        cliPath: THIS_CLI_PATH,
      });
      process.stdout.write(JSON.stringify(response || {}));
      return;
    }
    process.stdout.write('{}');
  } catch {
    // Always fail open so hook glitches never block Antigravity IDE or CLI turns.
    process.stdout.write('{}');
  }
}

async function main() {
  const args = process.argv.slice(2);
  const cmd = args[0] || 'help';

  if (cmd === 'hook-run') {
    await runHookCommand(args[1] || '');
    return;
  }

  if (cmd === 'help' || cmd === '--help' || cmd === '-h') {
    printHelp();
    return;
  }

  if (cmd === '--version' || cmd === '-v') {
    console.log(CLI_VERSION);
    return;
  }

  if (cmd === 'join') {
    const noHook = args.includes('--no-hook');
    const withDaemon = args.includes('--daemon');
    const inviteParts = args.slice(1).filter((a) => !a.startsWith('--'));
    const raw = inviteParts.join(' ').trim();
    if (!raw) {
      console.error('Usage: agy-family join <agyfam://join?...> [--no-hook] [--daemon]');
      process.exit(1);
    }
    const parsed = decodeInviteInput(raw);
    const prev = getOrCreateClientConfig();
    const next = {
      deviceId: getOrCreateSharedDeviceId({ fallbackId: prev.deviceId }),
      url: parsed.url,
      token: parsed.token,
      memberName: parsed.memberName || prev.memberName || '',
      boardTitle: parsed.boardTitle || prev.boardTitle || '',
      ...(parsed.viewKey ? { viewKey: parsed.viewKey } : {}),
      ...(parsed.expectedEmailHash ? { expectedEmailHash: parsed.expectedEmailHash } : {}),
      joinedAt: Date.now(),
    };
    writePrivateJson(clientConfigPath(), next);
    rmSync(syncedHashesPath(), { force: true });
    rmSync(accountLedgerPath(), { force: true });
    console.log(`✓ Saved invite for "${next.memberName || 'member'}" -> ${next.url}`);

    if (!noHook) {
      const info = installAntigravityIntegration({
        executable: process.execPath,
        cliPath: THIS_CLI_PATH,
      });
      console.log(`✓ Installed /family zero-token command & auto-sync hook (${info.hooksFile})`);
    }
    if (withDaemon) {
      const d = installBackgroundDaemon({
        executable: process.execPath,
        cliPath: THIS_CLI_PATH,
      });
      if (d.kind === 'launchd' || d.kind === 'cron') {
        console.log(`✓ Installed background heartbeat (${d.kind}, every ${d.intervalSeconds}s)`);
      }
    }

    await runSyncOnce({ cfg: next, dryRun: false, fullSync: true });
    if (!noHook) {
      console.log('Tip: Type "/family" inside Antigravity IDE or agy CLI anytime (0 tokens).');
    }
    return;
  }

  if (cmd === 'sync') {
    const dryRun = args.includes('--dry-run');
    const watch = args.includes('--watch');
    const fullSync = args.includes('--full');
    const quiet = args.includes('--quiet');
    const daysIdx = args.indexOf('--days');
    const lookbackDays = daysIdx >= 0 ? Number(args[daysIdx + 1]) || 31 : 31;
    const intervalIdx = args.indexOf('--interval');
    const intervalSec = Math.max(30, intervalIdx >= 0 ? Number(args[intervalIdx + 1]) || 180 : 180);

    const cfg = getOrCreateClientConfig();
    await runSyncOnce({ cfg, dryRun, fullSync, quiet, lookbackDays });
    if (watch && !dryRun) {
      if (!quiet) console.log(`Watching local usage every ${intervalSec}s with delta sync (Ctrl+C to stop)...`);
      setInterval(() => {
        runSyncOnce({ cfg, dryRun: false, fullSync: false, quiet, lookbackDays }).catch((err) => {
          if (!quiet) console.error(`Sync error: ${err.message}`);
        });
      }, intervalSec * 1000);
    }
    return;
  }

  if (cmd === 'hook') {
    const action = (args[1] || 'status').toLowerCase();
    if (action === 'on' || action === 'install') {
      const info = installAntigravityIntegration({
        executable: process.execPath,
        cliPath: THIS_CLI_PATH,
      });
      console.log(`✓ Enabled /family slash command & Stop auto-sync hook:\n  Skill: ${info.skillFile}\n  Hooks: ${info.hooksFile}`);
      return;
    }
    if (action === 'off' || action === 'uninstall' || action === 'remove') {
      const info = uninstallAntigravityIntegration();
      console.log(`✓ Removed agy-family hook (${info.removedHook ? 'deleted' : 'not present'}) and /family skill (${info.removedSkill ? 'deleted' : 'not present'}).`);
      return;
    }
    const status = inspectAntigravityIntegration();
    console.log(`Antigravity /family Integration:`);
    console.log(`  Hook  : ${status.hookInstalled ? (status.hookEnabled ? 'enabled' : 'disabled') : 'not installed'} (${status.hooksFile})`);
    console.log(`  Skill : ${status.skillInstalled ? 'installed' : 'not installed'} (${status.skillFile})`);
    return;
  }

  if (cmd === 'daemon') {
    const action = (args[1] || 'status').toLowerCase();
    if (action === 'install' || action === 'on') {
      const intervalIdx = args.indexOf('--interval');
      const intervalSeconds = intervalIdx >= 0 ? Number(args[intervalIdx + 1]) || 300 : 300;
      const res = installBackgroundDaemon({
        executable: process.execPath,
        cliPath: THIS_CLI_PATH,
        intervalSeconds,
      });
      if (res.kind === 'unsupported') {
        console.log(`Background daemon auto-install is not supported on ${res.platform}; use "agy-family sync --watch" instead.`);
      } else {
        console.log(`✓ Installed background sync daemon (${res.kind}, every ${res.intervalSeconds}s).`);
      }
      return;
    }
    if (action === 'uninstall' || action === 'off' || action === 'remove') {
      const res = uninstallBackgroundDaemon();
      console.log(`✓ Background daemon (${res.kind}): ${res.removed ? 'removed' : 'not installed'}.`);
      return;
    }
    const status = inspectBackgroundDaemon();
    console.log(`Background heartbeat daemon (${status.kind}): ${status.installed ? 'installed' : 'not installed'}`);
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

  if (cmd === 'pricing') {
    const action = (args[1] || 'status').toLowerCase();
    const srcIdx = args.indexOf('--source');
    const source = srcIdx >= 0 ? args[srcIdx + 1] || 'auto' : 'auto';
    if (action === 'sync') {
      const res = await syncLocalPricingCache({ source, force: true });
      if (!res.ok) {
        console.error(`Pricing sync failed (${res.error || 'unknown error'}); falling back to ${res.source}.`);
        process.exit(1);
      }
      console.log(`✓ Synced ${res.count} model rates from ${res.source} -> ${res.cachePath}`);
      return;
    }
    const { customPricing, pricingCache } = readLocalPricingSources();
    const customCount = customPricing ? Object.keys(customPricing).length : 0;
    const cacheCount = pricingCache?.rates ? Object.keys(pricingCache.rates).length : 0;
    console.log('3-Tier Pricing Engine Status:');
    console.log(`  Tier 1 (Custom overrides) : ${customCount > 0 ? `${customCount} model(s)` : 'none'}`);
    console.log(
      `  Tier 2 (Live cache)       : ${cacheCount > 0 ? `${cacheCount} models (${pricingCache.source || 'models.dev'}, updated ${new Date(pricingCache.fetchedAt || 0).toISOString()})` : 'not synced yet (run "agy-family pricing sync")'}`,
    );
    console.log('  Tier 3 (Built-in table)   : active (calibrated from models.dev)');
    return;
  }

  if (cmd === 'status') {
    const cfg = getOrCreateClientConfig();
    if (!cfg.url) {
      console.error('Not joined to any family group yet. Run: agy-family join <agyfam://join?...>');
      process.exit(1);
    }
    const pIdx = args.indexOf('--period');
    const period = pIdx >= 0 ? args[pIdx + 1] || 'today' : 'today';
    const kIdx = args.indexOf('--view-key');
    const viewKey = kIdx >= 0 ? args[kIdx + 1] || '' : cfg.viewKey || '';
    const board = await fetchBoardSummary({ url: cfg.url, viewKey, period });
    const s = board.summary || {};
    const headerExtra =
      s.quotaMode === 'pool'
        ? `Pool Used ${s.poolUsedPct ?? 0}% (${Number(s.poolTotalCredits || 0).toLocaleString()} Credits · ref $${Number(s.totalUsd || 0).toFixed(2)})`
        : `Ref $${Number(s.totalUsd || 0).toFixed(2)}`;
    console.log(
      `${board.boardTitle} (${board.period}) — Online ${s.onlineCount}/${s.memberCount} (limit ${s.maxMembers || 6}) · ${headerExtra}`,
    );
    for (const m of board.members || []) {
      const role = m.role === 'manager' ? ' [Mgr]' : '';
      const qStatus = m.quotaStatus || 'ok';
      const flag = qStatus === 'over' ? ' [OVER SHARE]' : qStatus === 'warn' ? ' [ABOVE SHARE]' : '';
      const acctFlag =
        m.accountStatus === 'mismatch'
          ? ' [non-family paused]'
          : m.accountStatus === 'verified'
            ? ' [✓ family acct]'
            : '';
      const shareStr = `${Number(m.sharePct || 0).toFixed(1)}%`.padStart(6);
      const quotaStr = `quota ${Number(m.quotaPct ?? 100).toFixed(1)}%`.padEnd(13);
      console.log(
        `  ${(m.name + role).padEnd(18)} ${shareStr} (${quotaStr} · ref $${Number(m.usedUsd || 0).toFixed(2)})  ${m.online ? 'online' : 'offline'}${acctFlag}${flag}`,
      );
    }
    return;
  }

  if (cmd === 'leave') {
    rmSync(clientConfigPath(), { force: true });
    rmSync(syncedHashesPath(), { force: true });
    rmSync(accountLedgerPath(), { force: true });
    rmSync(lastResultPath(), { force: true });
    console.log('✓ Disconnected from family group and removed local invite token.');
    return;
  }

  if (cmd === 'uninstall') {
    uninstallAntigravityIntegration();
    uninstallBackgroundDaemon();
    rmSync(clientConfigPath(), { force: true });
    rmSync(syncedHashesPath(), { force: true });
    rmSync(accountLedgerPath(), { force: true });
    rmSync(lastResultPath(), { force: true });
    rmSync(scanCachePath(), { force: true });
    console.log('✓ Removed agy-family hook, /family skill, background daemon, and local credentials.');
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
  if (process.argv[2] === 'hook-run') {
    process.stdout.write('{}');
    return;
  }
  console.error(`Error: ${err?.message || err}`);
  process.exit(1);
});
