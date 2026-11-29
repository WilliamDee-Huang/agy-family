// Privacy-safe sync payload builder, delta-bucket differ, and HTTP client.

import { createHash, randomBytes } from 'node:crypto';
import { aggregateHourlyBuckets, DEFAULT_LOOKBACK_DAYS } from './buckets.mjs';
import { normalizeBaseUrl } from './invite.mjs';
import { scanLocalUsage } from './scanner.mjs';

export function deriveAnonymousDeviceId(seed) {
  const input = String(seed || '').trim() || randomBytes(16).toString('hex');
  return createHash('sha256').update(`agy-family-device:${input}`).digest('hex').slice(0, 16);
}

export function bucketKey(bucket) {
  return `${bucket.hourMs}|${bucket.source}|${bucket.model}`;
}

export function bucketFingerprint(bucket) {
  return `${bucket.inputTokens}:${bucket.outputTokens}:${bucket.cacheReadTokens}:${bucket.thinkingTokens || 0}:${bucket.steps}:${bucket.estUsd}`;
}

export function diffSyncBuckets(buckets, syncedHashes = null, { fullSync = false } = {}) {
  const prev = syncedHashes && typeof syncedHashes === 'object' ? syncedHashes : {};
  const nextSyncedHashes = {};
  const changed = [];

  for (const b of buckets || []) {
    const key = bucketKey(b);
    const fp = bucketFingerprint(b);
    nextSyncedHashes[key] = fp;
    if (fullSync || prev[key] !== fp) {
      changed.push(b);
    }
  }

  return {
    buckets: changed,
    nextSyncedHashes,
    totalBuckets: (buckets || []).length,
    changedBuckets: changed.length,
  };
}

export async function buildSyncPayload({
  deviceId,
  clientKind = 'cli',
  clientVersion = '0.2.1',
  home,
  roots = null,
  sourceFilter = 'all',
  reader = null,
  fileCache = null,
  syncedHashes = null,
  fullSync = false,
  lookbackDays = DEFAULT_LOOKBACK_DAYS,
  now = Date.now(),
} = {}) {
  const scan = await scanLocalUsage({ home, roots, sourceFilter, reader, fileCache });
  const sinceMs = now - Math.max(1, Number(lookbackDays) || DEFAULT_LOOKBACK_DAYS) * 24 * 60 * 60 * 1000;
  const allBuckets = aggregateHourlyBuckets(scan.entries, { sinceMs, now });

  const useDelta = !fullSync && syncedHashes && typeof syncedHashes === 'object';
  const diff = diffSyncBuckets(allBuckets, useDelta ? syncedHashes : null, { fullSync: !useDelta });

  const payload = {
    schemaVersion: 1,
    syncMode: useDelta ? 'delta' : 'full',
    deviceId: String(deviceId || deriveAnonymousDeviceId()).slice(0, 32),
    client: {
      kind: clientKind === 'extension' ? 'extension' : 'cli',
      version: String(clientVersion || '0.2.1').slice(0, 24),
    },
    syncedAt: now,
    lookbackDays: Math.max(1, Number(lookbackDays) || DEFAULT_LOOKBACK_DAYS),
    odometer: scan.odometer || { dbFiles: 0, allTimeSteps: 0, allTimeTokens: 0 },
    buckets: diff.buckets,
  };

  return {
    payload,
    scan,
    nextSyncedHashes: diff.nextSyncedHashes,
    stats: {
      totalBuckets: diff.totalBuckets,
      changedBuckets: diff.changedBuckets,
      deltaSaved: Math.max(0, diff.totalBuckets - diff.changedBuckets),
    },
  };
}

export async function pushSyncPayload({ url, token, payload, fetchFn = globalThis.fetch, timeoutMs = 15_000 } = {}) {
  const endpoint = `${normalizeBaseUrl(url)}/api/sync`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchFn(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${String(token || '').trim()}`,
      },
      body: JSON.stringify(payload),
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
      throw new Error(json?.error || `Sync failed (HTTP ${res.status}): ${text.slice(0, 200)}`);
    }
    return json;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchBoardSummary({ url, viewKey = '', period = 'today', fetchFn = globalThis.fetch, timeoutMs = 10_000 } = {}) {
  const base = normalizeBaseUrl(url);
  const qs = new URLSearchParams({ period });
  if (viewKey) qs.set('key', viewKey);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchFn(`${base}/api/board?${qs.toString()}`, {
      method: 'GET',
      signal: controller.signal,
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json?.error || `Board fetch failed (HTTP ${res.status})`);
    return json;
  } finally {
    clearTimeout(timer);
  }
}
