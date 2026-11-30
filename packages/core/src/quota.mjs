// Read-only local Antigravity subscription quota reader & master quota helper.
// Reads ONLY numeric quota fractions, reset timestamps, and coarse plan tier labels
// from local agy-bar / agy-family caches. NEVER reads or transmits OAuth credentials.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { hashEmailSha256, maskEmailHint, normalizeEmail, normalizeSha256Hex } from './account.mjs';

const EPOCH_SENTINEL_MS = 86_400_000;
const AUTO_REFRESH_MIN_AGE_MS = 10 * 60 * 1000;

export function hashQuotaKeySha1(email) {
  const clean = normalizeEmail(email);
  if (!clean) return '';
  return createHash('sha1').update(clean).digest('hex').slice(0, 12);
}

export function normalizePlanTier(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const up = s.toUpperCase();
  if (up === 'ULTRA' || up.includes('ULTRA')) return 'Google AI Ultra';
  if (up === 'PRO' || up.includes('PRO')) return 'Google AI Pro';
  if (up === 'FREE') return 'Free';
  return s.slice(0, 40);
}

export function agyBarDir(home = homedir()) {
  return join(home, '.gemini', 'config', 'agy-bar');
}

export function masterConfigPath(home = homedir()) {
  return join(home, '.config', 'agy-family', 'master.json');
}

export function localQuotaCachePath(home = homedir()) {
  return join(home, '.config', 'agy-family', 'quota-cache.json');
}

function readJsonSafe(filePath) {
  if (!filePath || !existsSync(filePath)) return null;
  try {
    return JSON.parse(readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function writePrivateJson(filePath, data) {
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
  try {
    chmodSync(filePath, 0o600);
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
  writePrivateJson(fp, data);
  return fp;
}

export function removeMasterConfig({ home = homedir() } = {}) {
  const fp = masterConfigPath(home);
  if (!existsSync(fp)) return false;
  rmSync(fp, { force: true });
  return true;
}

export function readAgyBarAccounts({ home = homedir() } = {}) {
  const idx = readJsonSafe(join(agyBarDir(home), 'accounts', 'index.json'));
  if (!idx || !Array.isArray(idx.accounts)) return [];
  return idx.accounts
    .filter((a) => a && typeof a === 'object')
    .map((a) => ({
      id: String(a.id || ''),
      alias: String(a.alias || ''),
      maskedEmail: String(a.maskedEmail || ''),
      quotaKey: String(a.quotaKey || a.emailHash || ''),
      tier: normalizePlanTier(a.tier || ''),
      rawTier: String(a.tier || ''),
      authStatus: String(a.authStatus || 'ok'),
      lastRefreshedAt: Number(a.lastRefreshedAt) || null,
    }));
}

export function readAgyBarQuotaCache({ home = homedir() } = {}) {
  const raw = readJsonSafe(join(agyBarDir(home), 'quota-cache.json'));
  return raw && typeof raw === 'object' ? raw : null;
}

function readLocalActiveEmailInMemory(home = homedir()) {
  const tokPath = join(home, '.gemini', 'jetski-standalone-oauth-token');
  if (!existsSync(tokPath)) return '';
  try {
    let raw = readFileSync(tokPath, 'utf8').trim();
    const prefix = 'go-keyring-base64:';
    if (raw.startsWith(prefix)) {
      raw = Buffer.from(raw.slice(prefix.length), 'base64').toString('utf8').trim();
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return '';
    const direct = normalizeEmail(parsed.id_token_email || parsed.email || parsed.token?.email || '');
    if (direct) return direct;
    const jwt = parsed.id_token || parsed.token?.id_token || '';
    if (typeof jwt === 'string' && jwt.includes('.')) {
      const parts = jwt.trim().split('.');
      if (parts[1]) {
        const claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
        return normalizeEmail(claims?.email || '');
      }
    }
  } catch {
    return '';
  }
  return '';
}

function normalizeBucketEntry(raw) {
  if (!raw || typeof raw !== 'object' || raw.disabled === true) return null;
  const f = Number(raw.remaining_fraction ?? raw.remainingFraction ?? raw.remaining);
  if (!Number.isFinite(f) || f < 0) return null;
  const clamped = Math.max(0, Math.min(1, f > 1 && f <= 100 ? f / 100 : f));
  const rawReset = raw.reset_ts ?? raw.resetAt ?? raw.reset_time ?? raw.resetTime ?? null;
  let resetTime = null;
  if (rawReset !== null && rawReset !== undefined && rawReset !== '') {
    const ms = typeof rawReset === 'number' ? rawReset : Date.parse(String(rawReset));
    if (Number.isFinite(ms) && ms > EPOCH_SENTINEL_MS) {
      resetTime = new Date(ms).toISOString();
    }
  }
  return {
    remainingFraction: Math.round(clamped * 10_000) / 10_000,
    ...(resetTime ? { resetTime } : {}),
  };
}

function normalizeQuotaBucketsMap(rawBuckets) {
  if (!rawBuckets || typeof rawBuckets !== 'object') return null;
  const out = {};
  for (const key of ['gemini-5h', 'gemini-weekly', '3p-5h', '3p-weekly']) {
    const norm = normalizeBucketEntry(rawBuckets[key]);
    if (norm) out[key] = norm;
  }
  return Object.keys(out).length > 0 ? out : null;
}

export function extractLocalSubscriptionQuota({
  home = homedir(),
  masterConfig = undefined,
  expectedEmailHash = '',
  now = Date.now(),
} = {}) {
  const mCfg = masterConfig !== undefined ? masterConfig : readMasterConfig({ home });
  const barAccounts = readAgyBarAccounts({ home });
  const barCache = readAgyBarQuotaCache({ home });

  // Priority 1: Explicitly bound Master Account (via `agy-family master bind`)
  if (mCfg && (mCfg.quotaKey || mCfg.alias)) {
    const matchedAcct =
      barAccounts.find((a) => mCfg.quotaKey && a.quotaKey === mCfg.quotaKey) ||
      barAccounts.find((a) => mCfg.alias && a.alias.toLowerCase() === String(mCfg.alias).toLowerCase()) ||
      null;
    const key = matchedAcct?.quotaKey || mCfg.quotaKey || '';
    const cacheEntry =
      (key && barCache?.accounts?.[key]) ||
      (key && barCache?.accountKey === key ? { updatedAt: barCache.updatedAt, buckets: barCache.buckets } : null) ||
      null;
    const buckets = normalizeQuotaBucketsMap(cacheEntry?.buckets);
    if (buckets) {
      const obsMs = Math.max(
        Number(cacheEntry?.updatedAt) || 0,
        ...Object.values(cacheEntry?.buckets || {}).map((b) => Number(b?.observedAt) || 0),
      );
      return {
        planTier: matchedAcct?.tier || normalizePlanTier(mCfg.planTier || ''),
        accountLabel: matchedAcct?.maskedEmail || mCfg.maskedEmail || mCfg.alias || '',
        source: 'agy-bar',
        isMasterExplicit: true,
        observedAt: obsMs > EPOCH_SENTINEL_MS ? obsMs : now,
        buckets,
      };
    }
  }

  // Priority 2: Auto-match active CLI account in agy-bar cache (ONLY if unbound or matches expectedEmailHash)
  const activeEmail = readLocalActiveEmailInMemory(home);
  const cleanExpected = normalizeSha256Hex(expectedEmailHash);
  const activeSha256 = activeEmail ? hashEmailSha256(activeEmail) : '';
  const emailAllowed = !cleanExpected || (activeSha256 && activeSha256 === cleanExpected);

  if (activeEmail && emailAllowed && barCache) {
    const qKey = hashQuotaKeySha1(activeEmail);
    const cacheEntry =
      (qKey && barCache.accounts?.[qKey]) ||
      (qKey && barCache.accountKey === qKey ? { updatedAt: barCache.updatedAt, buckets: barCache.buckets } : null) ||
      null;
    const buckets = normalizeQuotaBucketsMap(cacheEntry?.buckets);
    if (buckets) {
      const matchedAcct = barAccounts.find((a) => a.quotaKey === qKey) || null;
      const obsMs = Math.max(
        Number(cacheEntry?.updatedAt) || 0,
        ...Object.values(cacheEntry?.buckets || {}).map((b) => Number(b?.observedAt) || 0),
      );
      return {
        planTier: matchedAcct?.tier || '',
        accountLabel: matchedAcct?.maskedEmail || maskEmailHint(activeEmail) || '',
        source: 'agy-bar',
        isMasterExplicit: false,
        observedAt: obsMs > EPOCH_SENTINEL_MS ? obsMs : now,
        buckets,
      };
    }
  }

  // Priority 3: Local agy-family quota cache fallback (e.g. `agy-family master set` / statusline capture)
  const localCache = readJsonSafe(localQuotaCachePath(home));
  if (localCache && typeof localCache === 'object') {
    const buckets = normalizeQuotaBucketsMap(localCache.buckets);
    if (buckets) {
      return {
        planTier: normalizePlanTier(localCache.planTier || localCache.tier || ''),
        accountLabel: String(localCache.accountLabel || mCfg?.maskedEmail || mCfg?.alias || ''),
        source: String(localCache.source || 'local-cache'),
        isMasterExplicit: Boolean(localCache.isMasterExplicit || mCfg),
        observedAt: Number(localCache.observedAt || localCache.updatedAt) || now,
        buckets,
      };
    }
  }

  return null;
}

export function refreshAgyBarAliasQuota(
  alias,
  { execFileSyncFn = execFileSync, timeoutMs = 25_000 } = {},
) {
  const cleanAlias = String(alias || '').trim();
  if (!cleanAlias || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,48}$/.test(cleanAlias)) {
    return { ok: false, error: 'Invalid agy-bar alias.' };
  }
  try {
    execFileSyncFn('agy-bar', ['account', 'refresh', cleanAlias], {
      stdio: 'pipe',
      timeout: timeoutMs,
      encoding: 'utf8',
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err?.stderr || err?.message || err).trim().slice(0, 200) };
  }
}

export function shouldAutoRefreshMasterQuota(masterConfig, quota, now = Date.now()) {
  if (!masterConfig?.autoRefresh || !masterConfig?.alias) return false;
  if (!quota || !quota.observedAt) return true;
  return now - Number(quota.observedAt) >= AUTO_REFRESH_MIN_AGE_MS;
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
