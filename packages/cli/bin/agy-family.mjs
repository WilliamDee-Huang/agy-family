#!/usr/bin/env node
// Zero-dependency unified CLI client, Antigravity /family Hook host, and self-host launcher for agy-family.

const _origEmitWarning = process.emitWarning;
process.emitWarning = function (warning, ...args) {
  const msg = typeof warning === 'string' ? warning : warning?.message || '';
  const type = typeof args[0] === 'string' ? args[0] : warning?.name || '';
  if (type === 'ExperimentalWarning' && /sqlite/i.test(msg)) return;
  return _origEmitWarning.call(this, warning, ...args);
};

import { spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildSyncPayload,
  decodeInviteInput,
  extractEmailFromHookPayload,
  extractLocalSubscriptionQuota,
  fetchBoardSummary,
  formatResetCountdown,
  getOrCreateSharedDeviceId,
  hashEmailSha256,
  masterConfigPath,
  normalizePlanTier,
  pushMasterQuotaToServer,
  pushSyncPayload,
  readAgyBarAccounts,
  readAgyBarQuotaCache,
  readLocalPricingSources,
  readMasterConfig,
  refreshAgyBarAliasQuota,
  removeMasterConfig,
  requestWebLoginTicket,
  shouldAutoRefreshMasterQuota,
  syncLocalPricingCache,
  writeActiveAccountCache,
  writeMasterConfig,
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
import {
  adminApiRequest,
  createMemberInvite,
  deployToCloudflare,
  hostConfigPath,
  readHostConfig,
  removeHostConfig,
  sanitizeWorkerName,
  writeHostConfig,
} from '../src/host.mjs';

const CLI_VERSION = '0.5.0';
const THIS_CLI_PATH = fileURLToPath(import.meta.url);
const PACKAGE_ROOT = resolve(dirname(THIS_CLI_PATH), '..', '..', '..');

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

function readFlag(args, name) {
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === name) {
      const next = args[i + 1];
      return next !== undefined && !next.startsWith('--') ? next : '';
    }
    if (a.startsWith(`${name}=`)) {
      return a.slice(name.length + 1);
    }
  }
  return '';
}

function printHelp() {
  console.log(`agy-family v${CLI_VERSION} — Google Family Group Transparent Usage Board & /family Hook CLI
One CLI for both joining a family group ("上车") and hosting your own board ("自己开车").

Join a Family Group (Member):
  agy-family join <agyfam://join?...> [--no-hook] [--daemon]
                                                Join a Google Family Group board & enable /family in IDE + CLI
  agy-family open [--link] [--readonly] [--ttl 60]
                                                Open the family board in your browser passwordlessly via a one-time CLI ticket
  agy-family sync [--dry-run] [--watch] [--full] [--quiet]
                                                Sync local Desktop IDE + CLI numeric usage (delta by default)
  agy-family status [--period today|7d|cycle|30d]
                                                View your quota progress and family leaderboard
  agy-family audit                              Inspect the exact last transmitted JSON payload
  agy-family pricing [sync]                     View or sync 3-tier model pricing cache (models.dev / litellm)
  agy-family hook [on|off|status]               Manage Antigravity IDE + CLI /family command & Stop auto-sync hook
  agy-family daemon [install|uninstall|status]  Manage background 5-minute OS heartbeat (macOS launchd / Linux cron)
  agy-family leave                              Disconnect this device and delete local invite token
  agy-family uninstall                          Remove hook, /family skill, OS daemon, and local credentials

Host Your Own Board (Family Manager):
  agy-family deploy [--name agy-family] [--title "..."] [--admin-key <key>] [--self] [--member <name>] [--email <gmail>] [--daemon]
                                                One-command deploy/upgrade on Cloudflare Workers + D1 (free tier, no git clone)
  agy-family master [bind [alias]|sync|set|status|unlink] [--refresh] [--daemon]
                                                Bind & sync the master account's live subscription quota (5h / weekly) to the board
  agy-family invite <name> [--email <gmail>] [--quota <pct>] [--role member|manager]
                                                Create a member and print their ready-to-paste one-line join command
  agy-family host [show|link|unlink]            View or link your hosted board URL, Admin Key, and D1 metadata
  agy-family serve [--port 8787] [--db path] [--admin-key <key>] [--title "..."]
                                                Start a self-hosted Node.js + SQLite board server locally or on a VPS

Privacy guarantee:
  Only read-only numeric SQLite metadata (hour bucket, model, token counts, est. USD) is scanned.
  Prompts, replies, code, file paths, and Google credentials are NEVER read or uploaded.`);
}

function openUrlInSystemBrowser(targetUrl, platform = process.platform) {
  if (platform === 'darwin') {
    const child = spawn('open', [targetUrl], { detached: true, stdio: 'ignore' });
    child.unref();
    return true;
  }
  if (platform === 'win32') {
    const child = spawn('cmd', ['/c', 'start', '', targetUrl], { detached: true, stdio: 'ignore', windowsHide: true });
    child.unref();
    return true;
  }
  const child = spawn('xdg-open', [targetUrl], { detached: true, stdio: 'ignore' });
  child.unref();
  return true;
}

function formatMasterQuotaLine(mq) {
  if (!mq || !mq.configured) return '';
  const fmtSlot = (pct, resetAt) => {
    if (pct === null || pct === undefined) return '—';
    const cd = formatResetCountdown(resetAt);
    return `${pct}%${cd ? ` (${cd})` : ''}`;
  };
  const tier = mq.planTier ? ` (${mq.planTier})` : '';
  const g = mq.gemini || {};
  const tp = mq.thirdParty || {};
  return `Master${tier}: Gemini 5h ${fmtSlot(g.fiveHourPct, g.fiveHourResetAt)} · wk ${fmtSlot(g.weeklyPct, g.weeklyResetAt)} | 3P 5h ${fmtSlot(tp.fiveHourPct, tp.fiveHourResetAt)} · wk ${fmtSlot(tp.weeklyPct, tp.weeklyResetAt)}`;
}

async function runMasterQuotaSync({
  home = homedir(),
  forceRefresh = false,
  quiet = false,
  urlOverride = '',
  adminKeyOverride = '',
} = {}) {
  const mCfg = readMasterConfig({ home });
  const host = readHostConfig({ home });
  const targetUrl = urlOverride || host?.url || '';
  const targetKey = adminKeyOverride || host?.adminKey || '';
  if (!mCfg || !targetUrl || !targetKey) return null;

  let quota = extractLocalSubscriptionQuota({ home, masterConfig: mCfg });
  if (mCfg.alias && (forceRefresh || shouldAutoRefreshMasterQuota(mCfg, quota))) {
    const ref = refreshAgyBarAliasQuota(mCfg.alias);
    if (ref.ok) {
      quota = extractLocalSubscriptionQuota({ home, masterConfig: mCfg });
      if (quota) quota = { ...quota, source: 'agy-bar-refresh' };
    } else if (!quiet && forceRefresh) {
      console.warn(`! Live agy-bar refresh failed (${ref.error}); falling back to cached quota.`);
    }
  }
  if (!quota) {
    if (!quiet) {
      console.warn(
        `! No cached subscription quota found for master "${mCfg.alias || mCfg.quotaKey}". Run "agy-bar account refresh ${mCfg.alias || ''}" or use "agy-family master set".`,
      );
    }
    return null;
  }

  const res = await pushMasterQuotaToServer({
    url: targetUrl,
    adminKey: targetKey,
    quota,
  });
  if (!quiet && res?.masterSubscriptionQuota) {
    console.log(`✓ Synced master subscription quota -> ${formatMasterQuotaLine(res.masterSubscriptionQuota)}`);
  }
  return res;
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

async function performJoin({ rawInvite, noHook = false, withDaemon = false }) {
  const parsed = decodeInviteInput(rawInvite);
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
  return next;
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
    await performJoin({ rawInvite: raw, noHook, withDaemon });
    return;
  }

  if (cmd === 'sync') {
    const dryRun = args.includes('--dry-run');
    const watch = args.includes('--watch');
    const fullSync = args.includes('--full');
    const quiet = args.includes('--quiet');
    const forceRefresh = args.includes('--refresh-quota') || args.includes('--refresh');
    const daysIdx = args.indexOf('--days');
    const lookbackDays = daysIdx >= 0 ? Number(args[daysIdx + 1]) || 31 : 31;
    const intervalIdx = args.indexOf('--interval');
    const intervalSec = Math.max(30, intervalIdx >= 0 ? Number(args[intervalIdx + 1]) || 180 : 180);

    const cfg = getOrCreateClientConfig();
    const hasMasterHost = Boolean(readMasterConfig() && readHostConfig()?.url && readHostConfig()?.adminKey);
    const hasMemberClient = Boolean(cfg.url && cfg.token);

    const runTick = async (isFirst) => {
      if (!dryRun && hasMasterHost) {
        try {
          await runMasterQuotaSync({ forceRefresh: isFirst && forceRefresh, quiet });
        } catch (err) {
          if (!quiet) console.error(`Master quota sync error: ${err.message}`);
        }
      }
      if (dryRun || hasMemberClient || !hasMasterHost) {
        try {
          await runSyncOnce({ cfg, dryRun, fullSync: isFirst && fullSync, quiet, lookbackDays });
        } catch (err) {
          // If this machine is also syncing master quota via daemon, don't fail the whole tick on a revoked member token.
          if (hasMasterHost && quiet) return;
          throw err;
        }
      }
    };

    await runTick(true);
    if (watch && !dryRun) {
      if (!quiet) console.log(`Watching local usage every ${intervalSec}s with delta sync (Ctrl+C to stop)...`);
      setInterval(() => {
        runTick(false).catch((err) => {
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

  if (cmd === 'open') {
    const printLinkOnly = args.includes('--link') || args.includes('--print-link') || args.includes('--url-only');
    const readonly = args.includes('--readonly') || args.includes('--member');
    const ttlFlag = readFlag(args, '--ttl');
    const ttlSec = ttlFlag ? Number(ttlFlag) || 60 : printLinkOnly ? 300 : 60;
    const urlOverride = readFlag(args, '--url');
    const adminKeyOverride = readFlag(args, '--admin-key');

    const host = readHostConfig();
    const cfg = getOrCreateClientConfig();
    const targetUrl = (urlOverride || host?.url || cfg?.url || '').replace(/\/+$/, '');
    if (!targetUrl) {
      console.error('Not joined or linked to any family board yet. Run "agy-family join <invite>" or "agy-family deploy".');
      process.exit(1);
    }

    const hostMatches = Boolean(host?.url && host.url.replace(/\/+$/, '') === targetUrl && host.adminKey);
    const clientMatches = Boolean(cfg?.url && cfg.url.replace(/\/+$/, '') === targetUrl && cfg.token);
    const useAdminKey = readonly ? '' : (adminKeyOverride || (hostMatches ? host.adminKey : ''));
    const useToken = clientMatches ? cfg.token : (!useAdminKey && cfg?.token ? cfg.token : '');

    const res = await requestWebLoginTicket({
      url: targetUrl,
      token: useToken,
      adminKey: useAdminKey,
      readonly,
      ttlSec,
    });

    const roleLabel = res.scope === 'admin'
      ? `admin${res.memberName ? ` + ${res.memberName}` : ''}`
      : (res.memberName || 'member');
    if (printLinkOnly) {
      console.log(`One-time login link (${roleLabel}, valid ${res.expiresInSec}s, single use):`);
      console.log(res.enterUrl);
      return;
    }

    openUrlInSystemBrowser(res.enterUrl);
    console.log(`✓ Opened family board in browser (${roleLabel}, one-time ticket valid ${res.expiresInSec}s)`);
    console.log(`  Board URL : ${targetUrl}`);
    return;
  }

  if (cmd === 'status') {
    const cfg = getOrCreateClientConfig();
    const host = readHostConfig();
    const targetUrl = cfg.url || host?.url || '';
    if (!targetUrl) {
      console.error('Not joined to any family group yet. Run: agy-family join <agyfam://join?...>');
      process.exit(1);
    }
    const pIdx = args.indexOf('--period');
    const period = pIdx >= 0 ? args[pIdx + 1] || 'today' : 'today';
    const kIdx = args.indexOf('--view-key');
    const viewKey = kIdx >= 0 ? args[kIdx + 1] || '' : cfg.viewKey || '';
    const hostMatches = Boolean(host?.url && host.url.replace(/\/+$/, '') === targetUrl.replace(/\/+$/, '') && host.adminKey);
    const board = await fetchBoardSummary({
      url: targetUrl,
      viewKey,
      token: cfg.token || '',
      adminKey: hostMatches ? host.adminKey : '',
      period,
    });
    const s = board.summary || {};
    const headerExtra =
      s.quotaMode === 'pool'
        ? `Pool Used ${s.poolUsedPct ?? 0}% (${Number(s.poolTotalCredits || 0).toLocaleString()} Credits · ref $${Number(s.totalUsd || 0).toFixed(2)})`
        : `Ref $${Number(s.totalUsd || 0).toFixed(2)}`;
    console.log(
      `${board.boardTitle} (${board.period}) — Online ${s.onlineCount}/${s.memberCount} (limit ${s.maxMembers || 6}) · ${headerExtra}`,
    );
    const mqLine = formatMasterQuotaLine(board.masterSubscriptionQuota);
    if (mqLine) console.log(`  ${mqLine}`);
    for (const m of board.members || []) {
      const role = m.role === 'manager' ? ' [Master]' : '';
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

  if (cmd === 'deploy' || cmd === 'up') {
    const workerName = readFlag(args, '--name');
    const databaseName = readFlag(args, '--db-name');
    const databaseId = readFlag(args, '--db-id');
    const boardTitle = readFlag(args, '--title');
    const adminKey = readFlag(args, '--admin-key');
    const rotateKey = args.includes('--rotate-key');
    const dryRun = args.includes('--dry-run');
    const joinSelf = args.includes('--self') || args.includes('--join-self');
    const noHook = args.includes('--no-hook');
    const withDaemon = args.includes('--daemon');
    const selfName = readFlag(args, '--member') || (() => {
      try {
        return userInfo().username || 'Owner';
      } catch {
        return 'Owner';
      }
    })();
    const selfEmail = readFlag(args, '--email');
    const selfQuota = readFlag(args, '--quota');

    const res = await deployToCloudflare({
      packageRoot: PACKAGE_ROOT,
      workerName,
      databaseName,
      databaseId,
      boardTitle,
      adminKey,
      rotateKey,
      dryRun,
      version: CLI_VERSION,
    });

    if (dryRun) {
      console.log(JSON.stringify(res, null, 2));
      return;
    }

    console.log(`\n✓ Deployed agy-family v${CLI_VERSION} to Cloudflare Workers + D1!`);
    console.log(`  Board URL  : ${res.url}`);
    console.log(`  Admin Key  : ${res.adminKey}`);
    console.log(`  D1 DB      : ${res.databaseName} (${res.databaseId})`);
    console.log(`  Host Saved : ${res.hostConfigPath}`);
    if (res.pricingSync?.ok) {
      console.log(`  Pricing    : synced ${res.pricingSync.count} model rates from ${res.pricingSync.source}`);
    }

    if (joinSelf) {
      const existingClient = getOrCreateClientConfig();
      const normExistingUrl = String(existingClient?.url || '').replace(/\/+$/, '');
      if (existingClient?.token && normExistingUrl === res.url) {
        console.log(`\n✓ This device is already joined to ${res.url} as "${existingClient.memberName || 'member'}".`);
        await runSyncOnce({ cfg: existingClient, dryRun: false, fullSync: false });
      } else {
        const overview = await adminApiRequest({
          url: res.url,
          adminKey: res.adminKey,
          path: '/api/admin/overview',
        });
        const existingMgr = (overview.members || []).find((m) => m.role === 'manager' && m.active);
        if (existingMgr) {
          console.log(
            `\nℹ Family Manager "${existingMgr.name}" already exists on this board (skipped creating duplicate manager).`,
          );
          console.log(
            `  To invite another member, run: agy-family invite "<name>" --email "<gmail>"`,
          );
        } else {
          const created = await createMemberInvite({
            url: res.url,
            adminKey: res.adminKey,
            name: selfName,
            role: 'manager',
            email: selfEmail,
            quotaPct: selfQuota ? Number(selfQuota) : null,
          });
          console.log(`\n✓ Created Family Manager "${created.member?.name || selfName}" — joining this device now...`);
          await performJoin({ rawInvite: created.inviteUri, noHook, withDaemon });
        }
      }
    }

    console.log('\nNext steps:');
    console.log(`  Open board    : ${res.url}`);
    console.log('  Invite member : agy-family invite "Alice" --email "alice@gmail.com"');
    if (!joinSelf) {
      console.log('  Join yourself : agy-family deploy --self --member "YourName" --daemon');
    }
    return;
  }

  if (cmd === 'invite') {
    const valueFlags = new Set(['--email', '--quota', '--role', '--color', '--url', '--admin-key']);
    const pos = [];
    for (let i = 1; i < args.length; i++) {
      const a = args[i];
      if (valueFlags.has(a)) {
        i += 1;
        continue;
      }
      if (a.startsWith('--')) continue;
      pos.push(a);
    }
    const memberName = pos.join(' ').trim();
    if (!memberName) {
      console.error('Usage: agy-family invite <name> [--email <gmail>] [--quota <pct>] [--role member|manager]');
      process.exit(1);
    }
    const hostCfg = readHostConfig();
    const url = readFlag(args, '--url') || hostCfg?.url || '';
    const adminKey = readFlag(args, '--admin-key') || hostCfg?.adminKey || process.env.AGY_FAMILY_ADMIN_KEY || '';
    if (!url || !adminKey) {
      console.error(
        'No hosted board configured locally. Run "agy-family deploy" first, or link an existing board with:\n  agy-family host link --url <https://...> --admin-key <adm_...>',
      );
      process.exit(1);
    }
    const email = readFlag(args, '--email');
    const quotaRaw = readFlag(args, '--quota');
    const role = readFlag(args, '--role') || 'member';
    const color = readFlag(args, '--color');
    const asJson = args.includes('--json');

    const res = await createMemberInvite({
      url,
      adminKey,
      name: memberName,
      role,
      email,
      quotaPct: quotaRaw ? Number(quotaRaw) : null,
      color,
    });
    if (asJson) {
      console.log(JSON.stringify(res, null, 2));
      return;
    }
    const m = res.member || {};
    console.log(`✓ Created ${m.role === 'manager' ? 'Family Manager' : 'member'} "${m.name || memberName}" on ${url}`);
    if (m.emailHint) console.log(`  Bound Google Email : ${m.emailHint} (SHA-256 only; non-family auto-excluded)`);
    if (m.quotaPct != null) console.log(`  Quota Share        : ${m.quotaPct}%`);
    console.log('\nSend this one-line join command (works for both Antigravity Desktop IDE & agy CLI):');
    console.log(`  ${res.joinCommand}`);
    console.log('\nRaw invite code:');
    console.log(`  ${res.inviteUri}`);
    return;
  }

  if (cmd === 'master') {
    const action = (args[1] || 'status').toLowerCase();
    const urlOverride = readFlag(args, '--url');
    const adminKeyOverride = readFlag(args, '--admin-key');
    const host = readHostConfig();
    const targetUrl = urlOverride || host?.url || '';
    const targetKey = adminKeyOverride || host?.adminKey || '';

    if (action === 'unlink' || action === 'remove' || action === 'clear') {
      const removed = removeMasterConfig();
      console.log(`✓ Local master subscription binding: ${removed ? 'removed' : 'not configured'}.`);
      return;
    }

    if (action === 'set') {
      if (!targetUrl || !targetKey) {
        console.error('No hosted board configured. Run "agy-family host link --url <...> --admin-key <...>" or pass --url and --admin-key.');
        process.exit(1);
      }
      const g5 = readFlag(args, '--gemini-5h');
      const gw = readFlag(args, '--gemini-weekly');
      const tp5 = readFlag(args, '--3p-5h') || readFlag(args, '--claude-5h');
      const tpw = readFlag(args, '--3p-weekly') || readFlag(args, '--claude-weekly');
      const tier = readFlag(args, '--tier') || 'Google AI Ultra';
      const label = readFlag(args, '--label') || '';
      const payload = {
        planTier: normalizePlanTier(tier),
        accountLabel: label,
        source: 'manual',
        observedAt: Date.now(),
        ...(g5 !== '' ? { gemini5hPct: Number(g5) } : {}),
        ...(gw !== '' ? { geminiWeeklyPct: Number(gw) } : {}),
        ...(tp5 !== '' ? { thirdParty5hPct: Number(tp5) } : {}),
        ...(tpw !== '' ? { thirdPartyWeeklyPct: Number(tpw) } : {}),
      };
      const res = await pushMasterQuotaToServer({ url: targetUrl, adminKey: targetKey, quota: payload });
      console.log(`✓ Updated master subscription quota -> ${formatMasterQuotaLine(res.masterSubscriptionQuota)}`);
      return;
    }

    if (action === 'sync') {
      if (!targetUrl || !targetKey) {
        console.error('No hosted board configured. Run "agy-family deploy" or "agy-family host link --url <...> --admin-key <...>".');
        process.exit(1);
      }
      const mCfg = readMasterConfig();
      if (!mCfg) {
        console.error('No master account bound yet. Run "agy-family master bind" to pick your master account.');
        process.exit(1);
      }
      const res = await runMasterQuotaSync({
        forceRefresh: args.includes('--refresh'),
        quiet: args.includes('--quiet'),
        urlOverride: targetUrl,
        adminKeyOverride: targetKey,
      });
      if (!res) process.exit(1);
      return;
    }

    if (action === 'bind') {
      const valueFlags = new Set(['--url', '--admin-key', '--tier', '--label']);
      const positional = [];
      for (let i = 2; i < args.length; i++) {
        const a = args[i];
        if (valueFlags.has(a)) {
          i++;
          continue;
        }
        if (a.startsWith('--')) continue;
        positional.push(a);
      }
      const query = positional[0] || '';
      const barAccounts = readAgyBarAccounts();
      const barCache = readAgyBarQuotaCache();
      const sortedAccounts = [...barAccounts].sort((a, b) => {
        const rank = (t) => (t.includes('Ultra') ? 3 : t.includes('Pro') ? 2 : 1);
        return rank(b.tier) - rank(a.tier);
      });

      if (!query) {
        if (sortedAccounts.length === 0) {
          console.log('No agy-bar accounts found on this machine.');
          console.log('You can either:');
          console.log('  1. Save your master account in agy-bar ("agy-bar account save"), then run "agy-family master bind <alias> --refresh --daemon"');
          console.log('  2. Or push manually: agy-family master set --tier "Google AI Ultra" --gemini-5h 80 --gemini-weekly 40 --3p-5h 100 --3p-weekly 100');
          return;
        }
        console.log('Detected local agy-bar accounts (choose your Google Family Master account):');
        sortedAccounts.forEach((a, idx) => {
          const entry = barCache?.accounts?.[a.quotaKey];
          const g5 = entry?.buckets?.['gemini-5h']?.remaining_fraction;
          const gw = entry?.buckets?.['gemini-weekly']?.remaining_fraction;
          const qSummary =
            g5 !== undefined || gw !== undefined
              ? `Gemini 5h ${g5 !== undefined ? `${Math.round(g5 * 100)}%` : '—'} · wk ${gw !== undefined ? `${Math.round(gw * 100)}%` : '—'}`
              : 'no cached quota yet';
          console.log(
            `  #${idx + 1}  ${a.alias.padEnd(16)} ${(a.tier || 'Unknown').padEnd(16)} ${(a.maskedEmail || '').padEnd(22)} ${qSummary}`,
          );
        });
        const suggested = sortedAccounts[0].alias;
        console.log(`\nBind master & enable background quota sync:\n  agy-family master bind ${suggested} --refresh --daemon`);
        return;
      }

      let matched = null;
      const numMatch = /^#?([1-9]\d*)$/.exec(query);
      if (numMatch) {
        matched = sortedAccounts[Number(numMatch[1]) - 1] || null;
      } else {
        const ql = query.toLowerCase();
        matched =
          sortedAccounts.find((a) => a.alias.toLowerCase() === ql) ||
          sortedAccounts.find((a) => a.quotaKey.toLowerCase() === ql) ||
          sortedAccounts.find((a) => a.alias.toLowerCase().startsWith(ql)) ||
          null;
      }
      if (!matched) {
        console.error(`Account "${query}" not found in agy-bar. Run "agy-family master bind" with no arguments to list available accounts.`);
        process.exit(1);
      }

      const autoRefresh = !args.includes('--no-auto-refresh');
      const saved = {
        alias: matched.alias,
        quotaKey: matched.quotaKey,
        maskedEmail: matched.maskedEmail,
        planTier: matched.tier || '',
        autoRefresh,
        boundAt: Date.now(),
      };
      const fp = writeMasterConfig(saved);
      console.log(`✓ Bound Master Subscription Account: ${matched.alias} (${matched.tier || 'Unknown'}${matched.maskedEmail ? ` · ${matched.maskedEmail}` : ''})`);
      console.log(`  Saved to     : ${fp} (chmod 600)`);
      console.log(`  Auto-refresh : ${autoRefresh ? 'enabled (via local agy-bar when cache > 10m)' : 'passive cache only'}`);

      if (args.includes('--daemon')) {
        const d = installBackgroundDaemon({ executable: process.execPath, cliPath: THIS_CLI_PATH });
        if (d.kind === 'launchd' || d.kind === 'cron') {
          console.log(`✓ Background sync daemon active (${d.kind}, every ${d.intervalSeconds}s)`);
        }
      }

      if (targetUrl && targetKey) {
        await runMasterQuotaSync({
          forceRefresh: args.includes('--refresh'),
          quiet: false,
          urlOverride: targetUrl,
          adminKeyOverride: targetKey,
        });
      } else {
        console.log('ℹ No hosted board linked yet — run "agy-family host link --url <...> --admin-key <...>" or "agy-family deploy", then "agy-family master sync".');
      }
      return;
    }

    // Default: `agy-family master status`
    const mCfg = readMasterConfig();
    console.log('Master Subscription Quota Status:');
    if (mCfg) {
      console.log(`  Bound Account : ${mCfg.alias || mCfg.quotaKey}${mCfg.planTier ? ` (${mCfg.planTier})` : ''}${mCfg.maskedEmail ? ` · ${mCfg.maskedEmail}` : ''}`);
      console.log(`  Auto-refresh  : ${mCfg.autoRefresh ? 'on (local agy-bar)' : 'passive cache only'}`);
      console.log(`  Config File   : ${masterConfigPath()}`);
      const localQ = extractLocalSubscriptionQuota({ masterConfig: mCfg });
      if (localQ) {
        const g5 = localQ.buckets['gemini-5h']?.remainingFraction;
        const gw = localQ.buckets['gemini-weekly']?.remainingFraction;
        const c5 = localQ.buckets['3p-5h']?.remainingFraction;
        const cw = localQ.buckets['3p-weekly']?.remainingFraction;
        console.log(
          `  Local Cache   : Gemini 5h ${g5 !== undefined ? `${Math.round(g5 * 100)}%` : '—'} · wk ${gw !== undefined ? `${Math.round(gw * 100)}%` : '—'} | 3P 5h ${c5 !== undefined ? `${Math.round(c5 * 100)}%` : '—'} · wk ${cw !== undefined ? `${Math.round(cw * 100)}%` : '—'}`,
        );
      }
    } else {
      console.log('  Bound Account : none (run "agy-family master bind" to pick your master account)');
    }
    if (targetUrl && targetKey) {
      try {
        const ov = await adminApiRequest({ url: targetUrl, adminKey: targetKey, path: '/api/admin/overview', timeoutMs: 8_000 });
        const line = formatMasterQuotaLine(ov.masterSubscriptionQuota);
        console.log(`  Live Board    : ${line || 'not synced yet (run "agy-family master sync --refresh")'}`);
      } catch (err) {
        console.log(`  Live Board    : unreachable (${err.message})`);
      }
    }
    return;
  }

  if (cmd === 'host') {
    const action = (args[1] || 'show').toLowerCase();
    if (action === 'link') {
      const url = readFlag(args, '--url').replace(/\/+$/, '');
      const adminKey = readFlag(args, '--admin-key');
      if (!url || !adminKey) {
        console.error(
          'Usage: agy-family host link --url <https://...> --admin-key <adm_...> [--name <worker>] [--db-name <db>] [--db-id <uuid>] [--title <title>]',
        );
        process.exit(1);
      }
      const existing = readHostConfig() || {};
      const workerName = sanitizeWorkerName(readFlag(args, '--name') || existing.workerName || 'agy-family');
      const databaseName = readFlag(args, '--db-name') || existing.databaseName || `${workerName}-db`;
      const databaseId = readFlag(args, '--db-id') || existing.databaseId || '';
      const boardTitle = readFlag(args, '--title') || existing.boardTitle || 'Antigravity Family Board';
      const saved = writeHostConfig({
        provider: url.includes('.workers.dev') || databaseId ? 'cloudflare' : 'self-hosted',
        workerName,
        databaseName,
        databaseId,
        url,
        adminKey,
        boardTitle,
        version: CLI_VERSION,
        linkedAt: Date.now(),
      });
      console.log(`✓ Linked hosted board -> ${url}`);
      console.log(`  Saved to : ${saved} (chmod 600)`);
      console.log('  You can now run "agy-family invite <name>" or "agy-family deploy" (to upgrade).');
      return;
    }
    if (action === 'unlink' || action === 'remove') {
      const removed = removeHostConfig();
      console.log(`✓ Local host config: ${removed ? 'removed' : 'not configured'}.`);
      return;
    }
    const cfg = readHostConfig();
    if (!cfg) {
      console.log('No hosted board configured on this machine yet.');
      console.log('  Deploy a free Cloudflare board : agy-family deploy --self --daemon');
      console.log('  Or link an existing board      : agy-family host link --url <https://...> --admin-key <adm_...>');
      return;
    }
    if (args.includes('--json')) {
      console.log(JSON.stringify(cfg, null, 2));
      return;
    }
    console.log('Hosted Family Board:');
    console.log(`  Provider   : ${cfg.provider || 'cloudflare'}`);
    console.log(`  Board URL  : ${cfg.url || '(unknown)'}`);
    console.log(`  Admin Key  : ${cfg.adminKey || '(not saved)'}`);
    if (cfg.workerName) console.log(`  Worker     : ${cfg.workerName}`);
    if (cfg.databaseName) console.log(`  D1 DB      : ${cfg.databaseName}${cfg.databaseId ? ` (${cfg.databaseId})` : ''}`);
    console.log(`  Config     : ${hostConfigPath()}`);
    if (cfg.url && cfg.adminKey) {
      try {
        const ov = await adminApiRequest({ url: cfg.url, adminKey: cfg.adminKey, path: '/api/admin/overview', timeoutMs: 8_000 });
        const activeMembers = (ov.members || []).filter((m) => m.active);
        console.log(`  Members    : ${activeMembers.length}/6 (${activeMembers.map((m) => m.name).join(', ') || 'none'})`);
      } catch {
        // Offline or unreachable — skip live count quietly.
      }
    }
    return;
  }

  if (cmd === 'serve') {
    const portStr = readFlag(args, '--port');
    const hostStr = readFlag(args, '--host');
    const dbStr = readFlag(args, '--db');
    const keyStr = readFlag(args, '--admin-key');
    const titleStr = readFlag(args, '--title');
    const publicUrlStr = readFlag(args, '--public-url');
    const inst = await startNodeServer({
      ...(portStr ? { port: Number(portStr) } : {}),
      ...(hostStr ? { host: hostStr } : {}),
      ...(dbStr ? { dbPath: dbStr } : {}),
      ...(keyStr ? { adminKey: keyStr } : {}),
      ...(publicUrlStr ? { publicBaseUrl: publicUrlStr } : {}),
      ...(titleStr ? { envDefaults: { boardTitle: titleStr } } : {}),
    });
    const displayUrl = publicUrlStr || `http://${inst.host === '0.0.0.0' ? '127.0.0.1' : inst.host}:${inst.port}`;
    console.log(`agy-family server listening on http://${inst.host}:${inst.port}`);
    console.log(`Board URL : ${displayUrl}`);
    console.log(`Admin Key : ${inst.adminKey}${inst.generatedAdminKey ? ' (auto-generated)' : ''}`);
    console.log(`Invite    : agy-family invite "Alice" --url ${displayUrl} --admin-key ${inst.adminKey}`);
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
