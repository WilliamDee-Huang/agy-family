// Privacy-safe sync payload builder and HTTP client.

import { createHash, randomBytes } from 'node:crypto';
import { aggregateHourlyBuckets, DEFAULT_LOOKBACK_DAYS } from './buckets.mjs';
import { normalizeBaseUrl } from './invite.mjs';
import { scanLocalUsage } from './scanner.mjs';

export function deriveAnonymousDeviceId(seed) {
  const input = String(seed || '').trim() || randomBytes(16).toString('hex');
  return createHash('sha256').update(`agy-family-device:${input}`).digest('hex').slice(0, 16);
}

export async function buildSyncPayload({
  deviceId,
  clientKind = 'cli',
  clientVersion = '0.1.0',
  home,
  roots = null,
  sourceFilter = 'all',
  reader = null,
  fileCache = null,
  lookbackDays = DEFAULT_LOOKBACK_DAYS,
  now = Date.now(),
} = {}) {
  const scan = await scanLocalUsage({ home, roots, sourceFilter, reader, fileCache });
  const sinceMs = now - Math.max(1, Number(lookbackDays) || DEFAULT_LOOKBACK_DAYS) * 24 * 60 * 60 * 1000;
  const buckets = aggregateHourlyBuckets(scan.entries, { sinceMs, now });

  const payload = {
    schemaVersion: 1,
    deviceId: String(deviceId || deriveAnonymousDeviceId()).slice(0, 32),
    client: {
      kind: clientKind === 'extension' ? 'extension' : 'cli',
      version: String(clientVersion || '0.1.0').slice(0, 24),
    },
    syncedAt: now,
    lookbackDays: Math.max(1, Number(lookbackDays) || DEFAULT_LOOKBACK_DAYS),
    buckets,
  };

  return {
    payload,
    scan,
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
