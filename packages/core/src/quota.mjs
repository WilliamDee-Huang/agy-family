// Standalone, zero-secret, zero-external-tool subscription quota capture & master sync for agy-family.
// Captures official Antigravity CLI `statusLine` JSON payloads (plan_tier + 5h/weekly remaining_fraction & reset_time)
// into `~/.config/agy-family/quota-cache.json`, chaining cleanly with any existing user statusLine command.
// NEVER reads, stores, or transmits Google OAuth tokens or client secrets.

import { spawn } from 'node:child_process';
import { accessSync, chmodSync, constants as fsConstants, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { hashEmailSha256, maskEmailHint, normalizeEmail, normalizeSha256Hex } from './account.mjs';

const EPOCH_SENTINEL_MS = 86_400_000;
const RESET_TOLERANCE_MS = 5_000;
const MAX_CACHE_AGE_MS = 6 * 60 * 60 * 1000;
export const DEFAULT_QUOTA_PROBE_MIN_AGE_MS = 15 * 60 * 1000;
export const DEFAULT_QUOTA_PROBE_BACKOFF_MS = 10 * 60 * 1000;

export function normalizePlanTier(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const up = s.toUpperCase();
  if (up === 'ULTRA' || up.includes('ULTRA')) return 'Google AI Ultra';
  if (up === 'PRO' || up.includes('PRO')) return 'Google AI Pro';
  if (up === 'FREE') return 'Free';
  return s.slice(0, 40);
}

export function masterConfigPath(home = homedir()) {
  return join(home, '.config', 'agy-family', 'master.json');
}

export function localQuotaCachePath(home = homedir()) {
  return join(home, '.config', 'agy-family', 'quota-cache.json');
}

export function statusLineChainPath(home = homedir()) {
  return join(home, '.config', 'agy-family', 'statusline-chain.json');
}

export function agyCliSettingsPath(home = homedir()) {
  return join(home, '.gemini', 'antigravity-cli', 'settings.json');
}

function readJsonSafe(filePath) {
  if (!filePath || !existsSync(filePath)) return null;
  try {
    return JSON.parse(readFileSync(filePath, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return null;
  }
}

function writeJsonAtomic(filePath, data, mode = 0o600) {
  mkdirSync(dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`, { encoding: 'utf8', mode });
  try {
    renameSync(tmp, filePath);
  } catch (err) {
    try {
      rmSync(tmp, { force: true });
    } catch {}
    throw err;
  }
  try {
    chmodSync(filePath, mode);
  } catch {
    // Ignore on non-POSIX filesystems.
  }
}

export function readMasterConfig({ home = homedir() } = {}) {
  const raw = readJsonSafe(masterConfigPath(home));
  return raw && typeof raw === 'object' ? raw : null;
}

export function writeMasterConfig(data, { home = homedir() } = {}) {
  const fp = masterConfigPath(home);
  writeJsonAtomic(fp, data, 0o600);
  return fp;
}

export function removeMasterConfig({ home = homedir() } = {}) {
  const fp = masterConfigPath(home);
  const hadCfg = existsSync(fp);
  if (hadCfg) rmSync(fp, { force: true });
  const qFp = localQuotaCachePath(home);
  if (existsSync(qFp)) rmSync(qFp, { force: true });
  return hadCfg;
}

export function readLocalQuotaCache({ home = homedir() } = {}) {
  const raw = readJsonSafe(localQuotaCachePath(home));
  return raw && typeof raw === 'object' ? raw : null;
}

export function writeLocalQuotaCache(cacheObj, { home = homedir() } = {}) {
  const fp = localQuotaCachePath(home);
  writeJsonAtomic(fp, cacheObj, 0o600);
  return fp;
}

export function readLocalActiveEmailHint({ home = homedir(), platform = process.platform, env = process.env } = {}) {
  const tokPath = join(home, '.gemini', 'jetski-standalone-oauth-token');
  if (existsSync(tokPath)) {
    try {
      let raw = readFileSync(tokPath, 'utf8').trim();
      const prefix = 'go-keyring-base64:';
      if (raw.startsWith(prefix)) {
        raw = Buffer.from(raw.slice(prefix.length), 'base64').toString('utf8').trim();
      }
      const parsed = JSON.parse(raw);
      let email = normalizeEmail(parsed?.id_token_email || parsed?.email || parsed?.token?.email || '');
      if (!email) {
        const jwt = parsed?.id_token || parsed?.token?.id_token || '';
        if (typeof jwt === 'string' && jwt.includes('.')) {
          const p1 = jwt.trim().split('.')[1];
          if (p1) {
            const claims = JSON.parse(Buffer.from(p1, 'base64url').toString('utf8'));
            email = normalizeEmail(claims?.email || '');
          }
        }
      }
      if (email) {
        return { email, emailHash: hashEmailSha256(email), maskedEmail: maskEmailHint(email), source: 'cli-token' };
      }
    } catch {}
  }

  // Fallback: Antigravity 2.0 Desktop app_storage.json
  const useEnvDirs = home === homedir() || env !== process.env;
  const appStorageCandidates =
    platform === 'darwin'
      ? [join(home, 'Library', 'Application Support', 'Antigravity', 'app_storage.json')]
      : platform === 'win32'
        ? [
            join((useEnvDirs && env.APPDATA) || join(home, 'AppData', 'Roaming'), 'Antigravity', 'app_storage.json'),
            join((useEnvDirs && env.LOCALAPPDATA) || join(home, 'AppData', 'Local'), 'Antigravity', 'app_storage.json'),
          ]
        : [join((useEnvDirs && env.XDG_CONFIG_HOME) || join(home, '.config'), 'Antigravity', 'app_storage.json')];

  for (const fp of appStorageCandidates) {
    const parsed = readJsonSafe(fp);
    const email = normalizeEmail(
      parsed?.['agy.onboarding.lastLoginUsername'] || parsed?.['agy.auth.email'] || parsed?.email || '',
    );
    if (email) {
      return { email, emailHash: hashEmailSha256(email), maskedEmail: maskEmailHint(email), source: 'desktop-app-storage' };
    }
  }
  return null;
}

function normalizeBucketEntry(raw, observedAt) {
  if (!raw || typeof raw !== 'object' || raw.disabled === true) return null;
  const f = Number(raw.remaining_fraction ?? raw.remainingFraction ?? raw.remaining);
  if (!Number.isFinite(f) || f < 0) return null;
  const clamped = Math.round(Math.max(0, Math.min(1, f > 1 && f <= 100 ? f / 100 : f)) * 10_000) / 10_000;
  const rawReset = raw.reset_ts ?? raw.resetAt ?? raw.reset_time ?? raw.resetTime ?? null;
  let resetTime = null;
  let resetTs = null;
  if (rawReset !== null && rawReset !== undefined && rawReset !== '') {
    const ms = typeof rawReset === 'number' ? rawReset : Date.parse(String(rawReset));
    if (Number.isFinite(ms) && ms > EPOCH_SENTINEL_MS) {
      resetTs = Math.round(ms);
      resetTime = new Date(resetTs).toISOString();
    }
  }
  return {
    remainingFraction: clamped,
    ...(resetTime ? { resetTime } : {}),
    ...(resetTs ? { resetTs } : {}),
    observedAt: Number(raw.observedAt) || observedAt,
  };
}

function pickFresherQuotaBucket(incoming, cached, now) {
  if (!incoming) return cached || null;
  if (!cached) return incoming;
  if (now - (Number(cached.observedAt) || 0) > MAX_CACHE_AGE_MS) return incoming;
  const inTs = incoming.resetTs || null;
  const caTs = cached.resetTs || null;
  if (inTs && caTs) {
    if (caTs > inTs + RESET_TOLERANCE_MS) return cached;
    if (inTs > caTs + RESET_TOLERANCE_MS) return incoming;
    return cached.remainingFraction < incoming.remainingFraction - 1e-6 ? cached : incoming;
  }
  if (!inTs && caTs && caTs > now && incoming.remainingFraction >= 0.999 && cached.remainingFraction < 0.999) {
    return cached;
  }
  return incoming;
}

function normalizeBucketsForOutput(rawBuckets, observedAt) {
  if (!rawBuckets || typeof rawBuckets !== 'object') return null;
  const out = {};
  for (const key of ['gemini-5h', 'gemini-weekly', '3p-5h', '3p-weekly']) {
    const b = normalizeBucketEntry(rawBuckets[key], observedAt);
    if (b) {
      out[key] = {
        remainingFraction: b.remainingFraction,
        ...(b.resetTime ? { resetTime: b.resetTime } : {}),
      };
    }
  }
  return Object.keys(out).length > 0 ? out : null;
}

/**
 * Passively ingest Antigravity CLI's official `statusLine` JSON payload into `~/.config/agy-family/quota-cache.json`.
 * Never stores plaintext email — stores only SHA-256 hash + masked hint + numeric quota fractions & reset timestamps.
 */
export function ingestStatusLineQuotaPayload(payload, { home = homedir(), now = Date.now() } = {}) {
  if (!payload || typeof payload !== 'object' || !payload.quota || typeof payload.quota !== 'object') {
    return { captured: false, matchedMaster: false, quota: null };
  }

  const rawEmail = normalizeEmail(payload.email || payload.account?.email || payload.user_email || '');
  const emailHash = rawEmail ? hashEmailSha256(rawEmail) : '';
  const maskedEmail = rawEmail ? maskEmailHint(rawEmail) : '';
  const accountKey = emailHash || 'default';
  const planTier = normalizePlanTier(payload.plan_tier || payload.planTier || payload.tier || '');

  const existing = readLocalQuotaCache({ home }) || { version: 1, accounts: {} };
  const accounts = existing.accounts && typeof existing.accounts === 'object' ? { ...existing.accounts } : {};
  const prevSlot = accounts[accountKey] && typeof accounts[accountKey] === 'object' ? accounts[accountKey] : {};
  const prevBuckets = prevSlot.buckets && typeof prevSlot.buckets === 'object' ? prevSlot.buckets : {};

  const mergedBuckets = {};
  for (const key of ['gemini-5h', 'gemini-weekly', '3p-5h', '3p-weekly']) {
    const inc = normalizeBucketEntry(payload.quota[key], now);
    const prev = normalizeBucketEntry(prevBuckets[key], prevSlot.updatedAt || now);
    const winner = pickFresherQuotaBucket(inc, prev, now);
    if (winner) mergedBuckets[key] = winner;
  }

  if (Object.keys(mergedBuckets).length === 0) {
    return { captured: false, matchedMaster: false, quota: null };
  }

  const nextSlot = {
    emailHash,
    accountLabel: maskedEmail || prevSlot.accountLabel || '',
    planTier: planTier || prevSlot.planTier || '',
    source: 'agy-family-statusline',
    observedAt: now,
    updatedAt: now,
    buckets: mergedBuckets,
  };
  accounts[accountKey] = nextSlot;

  writeLocalQuotaCache(
    {
      version: 1,
      lastAccountKey: accountKey,
      updatedAt: now,
      accounts,
    },
    { home },
  );

  const mCfg = readMasterConfig({ home });
  const mHash = normalizeSha256Hex(mCfg?.emailHash || '');
  const matchedMaster = Boolean(mCfg && (!mHash || (emailHash && emailHash === mHash)));

  const quotaOut = {
    emailHash: nextSlot.emailHash || '',
    planTier: nextSlot.planTier,
    accountLabel: (matchedMaster && mCfg?.emailAddress) || nextSlot.accountLabel || mCfg?.maskedEmail || '',
    source: nextSlot.source,
    isMasterExplicit: matchedMaster,
    observedAt: now,
    buckets: normalizeBucketsForOutput(mergedBuckets, now),
  };

  return { captured: true, matchedMaster, emailHash, quota: quotaOut };
}

export function extractLocalSubscriptionQuota({
  home = homedir(),
  masterConfig = undefined,
  expectedEmailHash = '',
  now = Date.now(),
} = {}) {
  const mCfg = masterConfig !== undefined ? masterConfig : readMasterConfig({ home });
  const cache = readLocalQuotaCache({ home });
  if (!cache || typeof cache !== 'object') return null;

  const pickSlot = (key) => {
    if (!key || !cache.accounts || typeof cache.accounts !== 'object') return null;
    const slot = cache.accounts[key];
    return slot && typeof slot === 'object' ? slot : null;
  };

  let slot = null;
  let isMasterExplicit = false;

  // Priority 1: Explicitly bound Master Account by SHA-256 emailHash
  const mHash = normalizeSha256Hex(mCfg?.emailHash || '');
  if (mCfg) {
    slot = (mHash && pickSlot(mHash)) || (!mHash && pickSlot(cache.lastAccountKey)) || (!mHash && pickSlot('default')) || null;
    if (slot) isMasterExplicit = true;
  }

  // Priority 2: Expected family member emailHash
  const cleanExpected = normalizeSha256Hex(expectedEmailHash);
  if (!slot && cleanExpected) {
    slot = pickSlot(cleanExpected);
  }

  // Priority 3: Unbound single-account fallback (legacy flat cache or lastAccountKey when no email hash bound)
  if (!slot && !cleanExpected && !mHash) {
    if (cache.buckets && typeof cache.buckets === 'object') {
      slot = cache;
    } else {
      slot = pickSlot(cache.lastAccountKey) || pickSlot('default');
    }
  }

  if (!slot) return null;
  const obs = Number(slot.observedAt || slot.updatedAt) || now;
  const buckets = normalizeBucketsForOutput(slot.buckets, obs);
  if (!buckets) return null;

  return {
    emailHash: normalizeSha256Hex(slot.emailHash || mHash || cleanExpected || ''),
    planTier: normalizePlanTier(slot.planTier || slot.tier || mCfg?.planTier || ''),
    accountLabel: String((isMasterExplicit && mCfg?.emailAddress) || slot.accountLabel || mCfg?.maskedEmail || ''),
    source: String(slot.source || 'agy-family-statusline'),
    isMasterExplicit,
    observedAt: obs,
    buckets,
  };
}

function shQuote(val) {
  return `'${String(val).replaceAll("'", "'\\''")}'`;
}

export function buildStatusLineTapCommand(executable, cliPath, platform = process.platform) {
  if (platform === 'win32') {
    const encoded = Buffer.from(pathToFileURL(cliPath).href).toString('base64');
    return `node -e "process.argv.push('hook-run','statusline');import(Buffer.from('${encoded}','base64').toString())"`;
  }
  return `${shQuote(executable)} ${shQuote(cliPath)} hook-run statusline`;
}

export function isManagedStatusLineCommand(cmd) {
  const s = String(cmd || '');
  return s.includes('agy-family') && s.includes('statusline');
}

export function installStatusLineTap({
  executable = process.execPath,
  cliPath,
  home = homedir(),
  platform = process.platform,
} = {}) {
  const settingsFile = agyCliSettingsPath(home);
  const chainFile = statusLineChainPath(home);
  const existingSettings = readJsonSafe(settingsFile) || {};
  const existingSl = existingSettings.statusLine && typeof existingSettings.statusLine === 'object' ? existingSettings.statusLine : null;

  let chainedCommand = '';
  if (existingSl && typeof existingSl.command === 'string' && existingSl.command.trim() && !isManagedStatusLineCommand(existingSl.command)) {
    chainedCommand = existingSl.command.trim();
    writeJsonAtomic(
      chainFile,
      {
        command: chainedCommand,
        enabled: existingSl.enabled !== false,
        type: existingSl.type || 'command',
        savedAt: Date.now(),
      },
      0o600,
    );
  } else {
    const savedChain = readJsonSafe(chainFile);
    if (savedChain?.command) chainedCommand = String(savedChain.command);
  }

  const tapCommand = buildStatusLineTapCommand(executable, cliPath, platform);
  const nextSettings = {
    ...existingSettings,
    statusLine: {
      type: 'command',
      command: tapCommand,
      enabled: true,
    },
  };
  writeJsonAtomic(settingsFile, nextSettings, 0o600);

  return {
    settingsFile,
    tapCommand,
    chained: Boolean(chainedCommand),
    chainedCommand,
  };
}

export function uninstallStatusLineTap({ home = homedir() } = {}) {
  const settingsFile = agyCliSettingsPath(home);
  const chainFile = statusLineChainPath(home);
  const settings = readJsonSafe(settingsFile);
  const chain = readJsonSafe(chainFile);
  let restored = false;

  if (settings && typeof settings === 'object') {
    const curCmd = settings.statusLine?.command || '';
    if (isManagedStatusLineCommand(curCmd)) {
      const next = { ...settings };
      if (chain?.command) {
        next.statusLine = {
          type: chain.type || 'command',
          command: chain.command,
          enabled: chain.enabled !== false,
        };
      } else {
        delete next.statusLine;
      }
      writeJsonAtomic(settingsFile, next, 0o600);
      restored = true;
    }
  }
  if (existsSync(chainFile)) rmSync(chainFile, { force: true });
  return { restored, hadChained: Boolean(chain?.command) };
}

export function inspectStatusLineTap({ home = homedir() } = {}) {
  const settings = readJsonSafe(agyCliSettingsPath(home));
  const chain = readJsonSafe(statusLineChainPath(home));
  const cmd = settings?.statusLine?.command || '';
  return {
    installed: isManagedStatusLineCommand(cmd),
    enabled: Boolean(settings?.statusLine?.enabled !== false && isManagedStatusLineCommand(cmd)),
    chained: Boolean(chain?.command),
  };
}

export function formatCompactStatusLineOutput(quota) {
  if (!quota || !quota.buckets) return '';
  const tier = (quota.planTier || '').replace(/^Google AI\s+/i, '').trim() || 'AGY';
  const g5 = quota.buckets['gemini-5h']?.remainingFraction;
  const gw = quota.buckets['gemini-weekly']?.remainingFraction;
  const parts = [tier];
  if (g5 !== undefined) parts.push(`G5h ${Math.round(g5 * 100)}%`);
  if (gw !== undefined) parts.push(`Wk ${Math.round(gw * 100)}%`);
  return parts.join(' · ');
}

export async function pushMasterQuotaToServer({
  url,
  adminKey,
  quota,
  fetchFn = globalThis.fetch,
  timeoutMs = 15_000,
} = {}) {
  const base = String(url || '').trim().replace(/\/+$/, '');
  if (!base) throw new Error('Board URL is required.');
  if (!adminKey) throw new Error('Admin Key is required to push master subscription quota.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchFn(`${base}/api/admin/master-quota`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Key': String(adminKey).trim(),
      },
      body: JSON.stringify(quota),
      signal: controller.signal,
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    if (!res.ok) {
      throw new Error(json?.error || `HTTP ${res.status}: ${text.slice(0, 160)}`);
    }
    return json;
  } finally {
    clearTimeout(timer);
  }
}

export function formatResetCountdown(resetAtMs, now = Date.now()) {
  if (!resetAtMs || !Number.isFinite(resetAtMs) || resetAtMs <= now) return '';
  const mins = Math.ceil((resetAtMs - now) / 60_000);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const remM = mins % 60;
  if (h < 24) return remM > 0 ? `${h}h${remM}m` : `${h}h`;
  const d = Math.floor(h / 24);
  const remH = h % 24;
  return remH > 0 ? `${d}d${remH}h` : `${d}d`;
}

export function quotaProbeStatePath(home = homedir()) {
  return join(home, '.config', 'agy-family', 'last-quota-probe.json');
}

function isExecutableFile(fp, platform = process.platform) {
  if (!fp || !existsSync(fp)) return false;
  if (platform === 'win32') return true;
  try {
    accessSync(fp, fsConstants.X_OK);
    return true;
  } catch {
    return false;
  }
}

export function resolveAgyCliBinary({ home = homedir(), env = process.env, platform = process.platform } = {}) {
  const override = String(env?.AGY_BIN || '').trim();
  if (override && isExecutableFile(override, platform)) return override;
  const binNames = platform === 'win32' ? ['agy.exe', 'agy.cmd', 'agy'] : ['agy'];
  const searchDirs = [
    join(home, '.local', 'bin'),
    join(home, '.gemini', 'antigravity-cli', 'bin'),
    ...(platform === 'darwin' ? ['/opt/homebrew/bin', '/usr/local/bin'] : ['/usr/local/bin', '/usr/bin']),
    ...String(env?.PATH || '')
      .split(delimiter)
      .filter(Boolean),
  ];
  const seen = new Set();
  for (const dir of searchDirs) {
    if (seen.has(dir)) continue;
    seen.add(dir);
    for (const name of binNames) {
      const candidate = join(dir, name);
      if (isExecutableFile(candidate, platform)) return candidate;
    }
  }
  return null;
}

export function resolvePython3Binary({ env = process.env, platform = process.platform } = {}) {
  if (platform === 'win32') return null;
  const candidates = [
    ...String(env?.PATH || '')
      .split(delimiter)
      .filter(Boolean)
      .map((d) => join(d, 'python3')),
    '/usr/bin/python3',
    '/opt/homebrew/bin/python3',
    '/usr/local/bin/python3',
  ];
  const seen = new Set();
  for (const fp of candidates) {
    if (seen.has(fp)) continue;
    seen.add(fp);
    if (isExecutableFile(fp, platform)) return fp;
  }
  return null;
}

/**
 * Decide whether this device should run a zero-token headless `agy --settings` statusLine startup probe
 * to refresh live 5h/weekly subscription quota even when members only use Desktop IDE (never opening CLI).
 */
export function shouldAutoProbeQuota({
  home = homedir(),
  expectedEmailHash = '',
  minAgeMs = DEFAULT_QUOTA_PROBE_MIN_AGE_MS,
  backoffMs = DEFAULT_QUOTA_PROBE_BACKOFF_MS,
  now = Date.now(),
  force = false,
  platform = process.platform,
  env = process.env,
} = {}) {
  if (platform !== 'darwin' && platform !== 'linux') {
    return { shouldProbe: false, reason: 'unsupported-platform' };
  }

  const localHint = readLocalActiveEmailHint({ home, platform, env });
  if (!localHint || localHint.source !== 'cli-token' || !localHint.emailHash) {
    return { shouldProbe: false, reason: 'no-cli-login' };
  }

  const cleanExpected = normalizeSha256Hex(expectedEmailHash);
  if (cleanExpected && localHint.emailHash !== cleanExpected) {
    return { shouldProbe: false, reason: 'account-mismatch', emailHash: localHint.emailHash };
  }

  const agyBin = resolveAgyCliBinary({ home, env, platform });
  if (!agyBin) {
    return { shouldProbe: false, reason: 'agy-not-found', emailHash: localHint.emailHash };
  }

  const python3Bin = resolvePython3Binary({ env, platform });
  if (!python3Bin) {
    return { shouldProbe: false, reason: 'python3-not-found', emailHash: localHint.emailHash };
  }

  if (!force) {
    const cache = readLocalQuotaCache({ home });
    const slot = cache?.accounts?.[localHint.emailHash] || null;
    const obs = Number(slot?.observedAt || slot?.updatedAt || 0);
    if (obs > 0 && now - obs < minAgeMs) {
      return { shouldProbe: false, reason: 'cache-fresh', ageMs: now - obs, emailHash: localHint.emailHash };
    }
    const probeState = readJsonSafe(quotaProbeStatePath(home));
    const lastAttempt = Number(probeState?.lastAttemptAt || 0);
    if (lastAttempt > 0 && now - lastAttempt < backoffMs) {
      return { shouldProbe: false, reason: 'backoff', ageMs: now - lastAttempt, emailHash: localHint.emailHash };
    }
  }

  return {
    shouldProbe: true,
    reason: force ? 'forced' : 'stale-cache',
    agyBin,
    python3Bin,
    emailHash: localHint.emailHash,
  };
}

const PTY_PROBE_PY = [
  'import json, os, pty, select, signal, subprocess, sys, time',
  'agy_bin, settings_json, out_file, timeout_s = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4])',
  'master, slave = pty.openpty()',
  'env = os.environ.copy()',
  'env["TERM"] = "xterm-256color"',
  'p = subprocess.Popen([agy_bin, "--settings", settings_json], stdin=slave, stdout=slave, stderr=slave, env=env, close_fds=True, start_new_session=True)',
  'os.close(slave)',
  't0 = time.time()',
  'got_quota_at = None',
  'try:',
  '    while time.time() - t0 < timeout_s:',
  '        if p.poll() is not None:',
  '            break',
  '        r, _, _ = select.select([master], [], [], 0.2)',
  '        if r:',
  '            try:',
  '                os.read(master, 4096)',
  '            except OSError:',
  '                break',
  '        if os.path.exists(out_file) and os.path.getsize(out_file) > 2:',
  '            try:',
  '                with open(out_file, "r", encoding="utf-8") as fh:',
  '                    d = json.load(fh)',
  '                if isinstance(d, dict) and isinstance(d.get("quota"), dict) and len(d["quota"]) > 0:',
  '                    if got_quota_at is None:',
  '                        got_quota_at = time.time()',
  '                    if d.get("plan_tier") or (time.time() - got_quota_at) >= 1.5:',
  '                        break',
  '            except Exception:',
  '                pass',
  'finally:',
  '    try:',
  '        os.killpg(os.getpgid(p.pid), signal.SIGTERM)',
  '    except Exception:',
  '        try:',
  '            p.terminate()',
  '        except Exception:',
  '            pass',
  '    try:',
  '        p.wait(timeout=2)',
  '    except Exception:',
  '        try:',
  '            os.killpg(os.getpgid(p.pid), signal.SIGKILL)',
  '        except Exception:',
  '            try:',
  '                p.kill()',
  '            except Exception:',
  '                pass',
  '    try:',
  '        os.close(master)',
  '    except Exception:',
  '        pass',
].join('\n');

/**
 * Run a zero-token, zero-conversation startup probe against the official `agy` CLI using `--settings`
 * (never touches user's settings.json, never sends a prompt, never reads or transmits OAuth secrets).
 * Captures fresh live `quota` + `plan_tier` + `email` into `~/.config/agy-family/quota-cache.json`.
 */
export async function probeLiveQuotaViaAgyCli({
  home = homedir(),
  expectedEmailHash = '',
  force = false,
  minAgeMs = DEFAULT_QUOTA_PROBE_MIN_AGE_MS,
  backoffMs = DEFAULT_QUOTA_PROBE_BACKOFF_MS,
  timeoutMs = 14_000,
  now = Date.now(),
  platform = process.platform,
  env = process.env,
  executable = process.execPath,
  probeRunner = null,
} = {}) {
  const decision = shouldAutoProbeQuota({
    home,
    expectedEmailHash,
    minAgeMs,
    backoffMs,
    now,
    force,
    platform,
    env,
  });
  if (!decision.shouldProbe) {
    return { probed: false, captured: false, matchedMaster: false, quota: null, reason: decision.reason };
  }

  const stateFile = quotaProbeStatePath(home);
  const prevState = readJsonSafe(stateFile) || {};
  try {
    writeJsonAtomic(
      stateFile,
      {
        ...prevState,
        lastAttemptAt: now,
        pid: process.pid,
      },
      0o600,
    );
  } catch {}

  let capturedPayload = null;
  let tmpDir = '';
  try {
    if (typeof probeRunner === 'function') {
      capturedPayload = await probeRunner({
        agyBin: decision.agyBin,
        python3Bin: decision.python3Bin,
        timeoutMs,
      });
    } else {
      tmpDir = mkdtempSync(join(tmpdir(), 'agy-family-probe-'));
      try {
        chmodSync(tmpDir, 0o700);
      } catch {}
      const outFile = join(tmpDir, 'quota.json');
      const capScript = join(tmpDir, 'cap.mjs');
      writeFileSync(
        capScript,
        `import fs from 'node:fs';\n` +
          `const chunks = [];\n` +
          `for await (const c of process.stdin) chunks.push(c);\n` +
          `const raw = Buffer.concat(chunks).toString('utf8').trim();\n` +
          `if (!raw) process.exit(0);\n` +
          `try {\n` +
          `  const j = JSON.parse(raw);\n` +
          `  if (j && typeof j.quota === 'object' && Object.keys(j.quota).length > 0) {\n` +
          `    const tmp = ${JSON.stringify(outFile)} + '.tmp';\n` +
          `    fs.writeFileSync(tmp, JSON.stringify({ email: j.email || '', plan_tier: j.plan_tier || '', quota: j.quota }), { mode: 0o600 });\n` +
          `    fs.renameSync(tmp, ${JSON.stringify(outFile)});\n` +
          `  }\n` +
          `} catch {}\n`,
        { encoding: 'utf8', mode: 0o700 },
      );

      const settingsJson = JSON.stringify({
        statusLine: {
          type: 'command',
          command: `${shQuote(executable)} ${shQuote(capScript)}`,
          enabled: true,
        },
      });

      const timeoutSec = Math.max(5, Math.min(25, Math.round(timeoutMs / 1000)));
      const childEnv = {
        ...env,
        HOME: home,
        TERM: 'xterm-256color',
        PATH: [
          dirname(decision.agyBin),
          dirname(executable),
          '/opt/homebrew/bin',
          '/usr/local/bin',
          '/usr/bin',
          '/bin',
          String(env?.PATH || ''),
        ]
          .filter(Boolean)
          .join(delimiter),
      };

      await new Promise((resolveDone) => {
        const child = spawn(decision.python3Bin, ['-c', PTY_PROBE_PY, decision.agyBin, settingsJson, outFile, String(timeoutSec)], {
          env: childEnv,
          stdio: ['ignore', 'ignore', 'ignore'],
        });
        const hardKill = setTimeout(() => {
          try {
            child.kill('SIGKILL');
          } catch {}
          resolveDone();
        }, timeoutMs + 3_000);
        hardKill.unref?.();
        child.on('error', () => {
          clearTimeout(hardKill);
          resolveDone();
        });
        child.on('close', () => {
          clearTimeout(hardKill);
          resolveDone();
        });
      });

      capturedPayload = readJsonSafe(outFile);
    }

    if (capturedPayload && typeof capturedPayload === 'object' && capturedPayload.quota) {
      const doneNow = typeof probeRunner === 'function' ? now : Date.now();
      const ingested = ingestStatusLineQuotaPayload(capturedPayload, { home, now: doneNow });
      try {
        writeJsonAtomic(
          stateFile,
          {
            lastAttemptAt: now,
            lastSuccessAt: ingested.captured ? doneNow : prevState.lastSuccessAt || 0,
            ok: Boolean(ingested.captured),
            reason: ingested.captured ? 'captured' : 'empty-quota',
          },
          0o600,
        );
      } catch {}
      return {
        probed: true,
        captured: Boolean(ingested.captured),
        matchedMaster: Boolean(ingested.matchedMaster),
        emailHash: ingested.emailHash || '',
        quota: ingested.quota || null,
        reason: ingested.captured ? 'captured' : 'empty-quota',
      };
    }

    try {
      writeJsonAtomic(
        stateFile,
        {
          ...prevState,
          lastAttemptAt: now,
          ok: false,
          reason: 'timeout',
        },
        0o600,
      );
    } catch {}
    return { probed: true, captured: false, matchedMaster: false, quota: null, reason: 'timeout' };
  } finally {
    if (tmpDir) {
      try {
        rmSync(tmpDir, { recursive: true, force: true });
      } catch {}
    }
  }
}
