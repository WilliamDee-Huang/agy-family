// Framework-free Web Standard Fetch API server shared across Cloudflare Workers (D1)
// and Docker / Node.js (built-in node:sqlite).

import { encodeInviteUri } from '../../core/src/invite.mjs';
import { estimateUsageUsd } from '../../core/src/pricing.mjs';
import { randomId, randomToken, sha256Hex, timingSafeEqualStr } from './crypto.mjs';
import { ensureSchema } from './schema.mjs';
import {
  buildBoardCsv,
  buildBoardPayload,
  buildMemberDetailPayload,
  computeCreditsReconciliation,
  computeMemberCapsSnapshot,
  loadSettings,
  roundUsd,
} from './stats.mjs';
import { renderDashboardHtml } from './ui.mjs';
import { dispatchWebhook, sendDedupedAlert } from './webhooks.mjs';

export const SERVER_VERSION = '0.2.0';
const MAX_BUCKETS_PER_SYNC = 1000;
const BATCH_CHUNK_SIZE = 50;
const ALLOWED_SETTINGS_KEYS = new Set([
  'boardTitle',
  'defaultDailyCapUsd',
  'defaultWeeklyCapUsd',
  'defaultCycleCapUsd',
  'cycleResetDay',
  'warnPct',
  'offlineAlertHours',
  'timezoneOffsetMin',
  'creditsPerUsd',
  'webhookUrl',
  'webhookType',
  'boardViewKey',
]);

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function jsonRes(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Key, X-View-Key',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      ...extraHeaders,
    },
  });
}

function htmlRes(html, status = 200) {
  return new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

async function readJsonBody(request, maxBytes = 512 * 1024) {
  const text = await request.text();
  if (text.length > maxBytes) throw new HttpError(413, 'Request payload too large.');
  if (!text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, 'Malformed JSON body.');
  }
}

function extractBearer(request) {
  const auth = request.headers.get('authorization') || '';
  const m = auth.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : '';
}

function inferPublicOrigin(request, configBaseUrl) {
  if (configBaseUrl) return String(configBaseUrl).replace(/\/+$/, '');
  const u = new URL(request.url);
  return `${u.protocol}//${u.host}`;
}

async function runBatchedWrites(db, statements) {
  if (!statements.length) return;
  if (typeof db.batch === 'function') {
    for (let i = 0; i < statements.length; i += BATCH_CHUNK_SIZE) {
      await db.batch(statements.slice(i, i + BATCH_CHUNK_SIZE));
    }
    return;
  }
  for (const s of statements) {
    await db.run(s.sql, s.params);
  }
}

const UPSERT_BUCKET_SQL = `INSERT INTO usage_buckets
  (member_id, device_id, bucket_hour_ms, source, model, input_tokens, output_tokens, cache_read_tokens, thinking_tokens, steps, est_usd, updated_at)
 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
 ON CONFLICT (member_id, device_id, bucket_hour_ms, source, model)
 DO UPDATE SET
   input_tokens = excluded.input_tokens,
   output_tokens = excluded.output_tokens,
   cache_read_tokens = excluded.cache_read_tokens,
   thinking_tokens = excluded.thinking_tokens,
   steps = excluded.steps,
   est_usd = excluded.est_usd,
   updated_at = excluded.updated_at
 WHERE
   usage_buckets.input_tokens != excluded.input_tokens OR
   usage_buckets.output_tokens != excluded.output_tokens OR
   usage_buckets.cache_read_tokens != excluded.cache_read_tokens OR
   usage_buckets.thinking_tokens != excluded.thinking_tokens OR
   usage_buckets.steps != excluded.steps OR
   usage_buckets.est_usd != excluded.est_usd`;

export function createApp({
  db,
  adminKey = '',
  publicBaseUrl = '',
  envDefaults = {},
  runtime = 'node',
  fetchFn = globalThis.fetch,
  nowFn = () => Date.now(),
  autoMigrate = true,
} = {}) {
  let migrated = false;

  async function initIfNeeded() {
    if (autoMigrate && !migrated) {
      await ensureSchema(db);
      migrated = true;
    }
  }

  async function requireAdmin(request) {
    if (!adminKey) {
      return jsonRes(
        {
          error:
            'Server has no AGY_FAMILY_ADMIN_KEY configured. Set it in Cloudflare Worker Settings -> Variables and Secrets (or .env in Docker).',
        },
        503,
      );
    }
    const provided = request.headers.get('x-admin-key') || extractBearer(request);
    const ok = await timingSafeEqualStr(provided, adminKey);
    if (!ok) return jsonRes({ error: 'Invalid admin key.' }, 401);
    return null;
  }

  async function requireViewKeyIfEnabled(request, url, settings) {
    if (!settings.boardViewKey) return null;
    const providedKey = url.searchParams.get('key') || request.headers.get('x-view-key') || '';
    const ok = await timingSafeEqualStr(providedKey, settings.boardViewKey);
    if (!ok) return jsonRes({ error: 'View key required.' }, 401);
    return null;
  }

  return async function fetch(request) {
    if (request.method === 'OPTIONS') {
      return jsonRes({ ok: true }, 204);
    }

    await initIfNeeded();
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const now = nowFn();

    try {
      // Health check
      if (request.method === 'GET' && path === '/health') {
        return jsonRes({ ok: true, version: SERVER_VERSION, runtime, time: now });
      }

      // Public Transparent Dashboard UI
      if (request.method === 'GET' && path === '/') {
        const settings = await loadSettings(db, envDefaults);
        return htmlRes(renderDashboardHtml({ boardTitle: settings.boardTitle }));
      }

      // Public Board JSON
      if (request.method === 'GET' && path === '/api/board') {
        const settings = await loadSettings(db, envDefaults);
        const viewErr = await requireViewKeyIfEnabled(request, url, settings);
        if (viewErr) return viewErr;
        const period = ['today', '7d', 'cycle', '30d'].includes(url.searchParams.get('period'))
          ? url.searchParams.get('period')
          : 'today';
        const board = await buildBoardPayload(db, { period, envDefaults, now });
        return jsonRes(board);
      }

      // Public Board CSV Settlement Export
      if (request.method === 'GET' && path === '/api/board/export.csv') {
        const settings = await loadSettings(db, envDefaults);
        const viewErr = await requireViewKeyIfEnabled(request, url, settings);
        if (viewErr) return viewErr;
        const period = ['today', '7d', 'cycle', '30d'].includes(url.searchParams.get('period'))
          ? url.searchParams.get('period')
          : 'cycle';
        const board = await buildBoardPayload(db, { period, envDefaults, now });
        const csv = buildBoardCsv(board);
        return new Response(csv, {
          status: 200,
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': `attachment; filename="agy-family-${period}.csv"`,
            'Cache-Control': 'no-store',
            'Access-Control-Allow-Origin': '*',
          },
        });
      }

      // Public Per-Member Drill-Down Detail
      const boardMemberMatch = path.match(/^\/api\/board\/member\/([^/]+)$/);
      if (request.method === 'GET' && boardMemberMatch) {
        const settings = await loadSettings(db, envDefaults);
        const viewErr = await requireViewKeyIfEnabled(request, url, settings);
        if (viewErr) return viewErr;
        const memberId = decodeURIComponent(boardMemberMatch[1]);
        const period = ['today', '7d', 'cycle', '30d'].includes(url.searchParams.get('period'))
          ? url.searchParams.get('period')
          : 'today';
        const detail = await buildMemberDetailPayload(db, memberId, { period, envDefaults, now });
        if (!detail) return jsonRes({ error: 'Member not found.' }, 404);
        return jsonRes(detail);
      }

      // Member Usage Sync (Bearer member token)
      if (request.method === 'POST' && path === '/api/sync') {
        const token = extractBearer(request);
        if (!token) return jsonRes({ error: 'Missing member Bearer token.' }, 401);
        const tokenHash = await sha256Hex(token);
        const member = await db.get('SELECT * FROM members WHERE token_hash = ? AND active = 1', [tokenHash]);
        if (!member) return jsonRes({ error: 'Invalid or revoked member token.' }, 401);

        const body = await readJsonBody(request);
        const deviceId = String(body.deviceId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
        if (!deviceId) return jsonRes({ error: 'Missing valid deviceId.' }, 400);

        const buckets = Array.isArray(body.buckets) ? body.buckets : [];
        if (buckets.length > MAX_BUCKETS_PER_SYNC) {
          return jsonRes({ error: `Too many buckets in one sync (max ${MAX_BUCKETS_PER_SYNC}).` }, 400);
        }

        const maxAllowedTs = now + 24 * 60 * 60 * 1000;
        const minAllowedTs = now - 400 * 24 * 60 * 60 * 1000;
        const writeStmts = [];

        for (const b of buckets) {
          if (!b || typeof b !== 'object') continue;
          const hourMs = Math.floor(Number(b.hourMs));
          if (!Number.isFinite(hourMs) || hourMs < minAllowedTs || hourMs > maxAllowedTs) continue;
          const normalizedHour = Math.floor(hourMs / 3_600_000) * 3_600_000;
          const source = b.source === 'cli' ? 'cli' : 'desktop';
          const model = String(b.model || 'Unknown').trim().slice(0, 64) || 'Unknown';
          const inputTokens = Math.max(0, Math.floor(Number(b.inputTokens) || 0));
          const outputTokens = Math.max(0, Math.floor(Number(b.outputTokens) || 0));
          const cacheReadTokens = Math.max(0, Math.floor(Number(b.cacheReadTokens) || 0));
          const thinkingTokens = Math.max(0, Math.floor(Number(b.thinkingTokens) || 0));
          const steps = Math.max(0, Math.floor(Number(b.steps) || 0));
          if (inputTokens + outputTokens + cacheReadTokens + steps === 0) continue;

          // Server recomputes est_usd from trusted pricing table (including fallback for unknown enums)
          // so clients cannot spoof artificially low USD totals.
          const serverEstUsd = estimateUsageUsd({
            model,
            input: inputTokens,
            output: outputTokens,
            cacheRead: cacheReadTokens,
            fallback: true,
          });
          const estUsd = serverEstUsd > 0 ? serverEstUsd : Math.max(0, roundUsd(b.estUsd || 0));

          writeStmts.push({
            sql: UPSERT_BUCKET_SQL,
            params: [
              member.id,
              deviceId,
              normalizedHour,
              source,
              model,
              inputTokens,
              outputTokens,
              cacheReadTokens,
              thinkingTokens,
              steps,
              estUsd,
              now,
            ],
          });
        }

        const clientKind = body.client?.kind === 'extension' ? 'extension' : 'cli';
        const clientVersion = String(body.client?.version || '').slice(0, 24);
        writeStmts.push({
          sql: 'UPDATE members SET last_seen_at = ?, last_client_kind = ?, last_client_version = ? WHERE id = ?',
          params: [now, clientKind, clientVersion, member.id],
        });

        await runBatchedWrites(db, writeStmts);
        const accepted = writeStmts.length - 1;

        const settings = await loadSettings(db, envDefaults);
        const capSnap = await computeMemberCapsSnapshot(db, member, settings, now);

        // Fire deduped cap alerts across daily, weekly, and cycle scopes
        const capAlerts = [
          {
            status: capSnap.dailyStatus,
            scope: 'daily',
            keySuffix: capSnap.dateKey,
            labelZh: '日约定上限',
            used: capSnap.dailyUsedUsd,
            cap: capSnap.dailyCapUsd,
            pct: capSnap.dailyPct,
          },
          {
            status: capSnap.weeklyStatus,
            scope: 'weekly',
            keySuffix: capSnap.weekKey,
            labelZh: '近 7 天约定上限',
            used: capSnap.weeklyUsedUsd,
            cap: capSnap.weeklyCapUsd,
            pct: capSnap.weeklyPct,
          },
          {
            status: capSnap.cycleStatus,
            scope: 'cycle',
            keySuffix: capSnap.cycleKey,
            labelZh: '本周期约定上限',
            used: capSnap.cycleUsedUsd,
            cap: capSnap.cycleCapUsd,
            pct: capSnap.cyclePct,
          },
        ];

        for (const ca of capAlerts) {
          if (ca.status !== 'over' && ca.status !== 'warn') continue;
          const isOver = ca.status === 'over';
          await sendDedupedAlert({
            db,
            alertKey: `cap:${ca.scope}:${member.id}:${ca.keySuffix}:${ca.status}`,
            kind: `cap.${ca.scope}.${ca.status}`,
            title: `[${settings.boardTitle}] ${ca.labelZh}${isOver ? '已超' : '预警'}`,
            message: `${member.name} ${ca.labelZh}已消耗 $${ca.used.toFixed(2)} / $${ca.cap.toFixed(2)} (${ca.pct}%)`,
            settings,
            payload: { memberName: member.name, scope: ca.scope, ...capSnap },
            now,
            fetchFn,
          });
        }

        const todayBoard = await buildBoardPayload(db, { period: 'today', envDefaults, now });

        return jsonRes({
          ok: true,
          acceptedBuckets: accepted,
          syncMode: body.syncMode === 'delta' ? 'delta' : 'full',
          syncedAt: now,
          boardUrl: inferPublicOrigin(request, publicBaseUrl),
          member: {
            id: member.id,
            name: member.name,
            ...capSnap,
          },
          pool: {
            todayUsd: todayBoard.summary.totalUsd,
            todayCapUsd: todayBoard.summary.totalCapUsd,
            onlineCount: todayBoard.summary.onlineCount,
            memberCount: todayBoard.summary.memberCount,
          },
        });
      }

      // --- Admin Routes ---
      if (path.startsWith('/api/admin/')) {
        const authErr = await requireAdmin(request);
        if (authErr) return authErr;

        if (request.method === 'GET' && path === '/api/admin/overview') {
          const settings = await loadSettings(db, envDefaults);
          const members = await db.all(
            'SELECT id, name, color, daily_cap_usd, weekly_cap_usd, cycle_cap_usd, active, created_at, last_seen_at, last_client_kind, last_client_version FROM members ORDER BY created_at ASC',
          );
          const snapshots = await db.all(
            'SELECT id, balance, note, recorded_at FROM credit_snapshots ORDER BY recorded_at DESC LIMIT 20',
          );
          const alerts = await db.all(
            'SELECT alert_key, kind, summary, sent_at FROM alert_log ORDER BY sent_at DESC LIMIT 20',
          );
          return jsonRes({ settings, members, snapshots, alerts });
        }

        if (request.method === 'POST' && path === '/api/admin/members') {
          const body = await readJsonBody(request);
          const name = String(body.name || '').trim().slice(0, 40);
          if (!name) return jsonRes({ error: 'Member name is required.' }, 400);
          const color = /^#[0-9a-fA-F]{6}$/.test(String(body.color || '')) ? body.color : '#38bdf8';
          const dailyCap = body.dailyCapUsd === null || body.dailyCapUsd === undefined ? null : Math.max(0, Number(body.dailyCapUsd));
          const weeklyCap = body.weeklyCapUsd === null || body.weeklyCapUsd === undefined ? null : Math.max(0, Number(body.weeklyCapUsd));
          const cycleCap = body.cycleCapUsd === null || body.cycleCapUsd === undefined ? null : Math.max(0, Number(body.cycleCapUsd));

          const id = randomId('mem');
          const token = randomToken('agf');
          const tokenHash = await sha256Hex(token);

          await db.run(
            `INSERT INTO members (id, name, color, token_hash, daily_cap_usd, weekly_cap_usd, cycle_cap_usd, active, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
            [id, name, color, tokenHash, dailyCap, weeklyCap, cycleCap, now],
          );

          const settings = await loadSettings(db, envDefaults);
          const origin = inferPublicOrigin(request, publicBaseUrl);
          const inviteUri = encodeInviteUri({
            url: origin,
            token,
            memberName: name,
            boardTitle: settings.boardTitle,
            viewKey: settings.boardViewKey || '',
          });

          return jsonRes(
            {
              ok: true,
              member: { id, name, color, dailyCapUsd: dailyCap, weeklyCapUsd: weeklyCap, cycleCapUsd: cycleCap },
              token,
              inviteUri,
            },
            201,
          );
        }

        const rotateMatch = path.match(/^\/api\/admin\/members\/([^/]+)\/rotate$/);
        if (request.method === 'POST' && rotateMatch) {
          const id = decodeURIComponent(rotateMatch[1]);
          const member = await db.get('SELECT id, name, color FROM members WHERE id = ?', [id]);
          if (!member) return jsonRes({ error: 'Member not found.' }, 404);

          const token = randomToken('agf');
          const tokenHash = await sha256Hex(token);
          await db.run('UPDATE members SET token_hash = ? WHERE id = ?', [tokenHash, id]);

          const settings = await loadSettings(db, envDefaults);
          const origin = inferPublicOrigin(request, publicBaseUrl);
          const inviteUri = encodeInviteUri({
            url: origin,
            token,
            memberName: member.name,
            boardTitle: settings.boardTitle,
            viewKey: settings.boardViewKey || '',
          });
          return jsonRes({ ok: true, member, token, inviteUri });
        }

        const memberMatch = path.match(/^\/api\/admin\/members\/([^/]+)$/);
        if (memberMatch) {
          const id = decodeURIComponent(memberMatch[1]);
          if (request.method === 'PATCH') {
            const existing = await db.get('SELECT * FROM members WHERE id = ?', [id]);
            if (!existing) return jsonRes({ error: 'Member not found.' }, 404);
            const body = await readJsonBody(request);
            const nextName = body.name !== undefined ? String(body.name).trim().slice(0, 40) || existing.name : existing.name;
            const nextColor =
              body.color !== undefined && /^#[0-9a-fA-F]{6}$/.test(String(body.color)) ? body.color : existing.color;
            const nextDaily = body.dailyCapUsd === undefined ? existing.daily_cap_usd : body.dailyCapUsd === null ? null : Math.max(0, Number(body.dailyCapUsd));
            const nextWeekly = body.weeklyCapUsd === undefined ? existing.weekly_cap_usd : body.weeklyCapUsd === null ? null : Math.max(0, Number(body.weeklyCapUsd));
            const nextCycle = body.cycleCapUsd === undefined ? existing.cycle_cap_usd : body.cycleCapUsd === null ? null : Math.max(0, Number(body.cycleCapUsd));
            const nextActive = body.active === undefined ? existing.active : body.active ? 1 : 0;

            await db.run(
              'UPDATE members SET name = ?, color = ?, daily_cap_usd = ?, weekly_cap_usd = ?, cycle_cap_usd = ?, active = ? WHERE id = ?',
              [nextName, nextColor, nextDaily, nextWeekly, nextCycle, nextActive, id],
            );
            return jsonRes({ ok: true, id, name: nextName, active: Boolean(nextActive) });
          }

          if (request.method === 'DELETE') {
            await runBatchedWrites(db, [
              { sql: 'DELETE FROM usage_buckets WHERE member_id = ?', params: [id] },
              { sql: 'DELETE FROM members WHERE id = ?', params: [id] },
            ]);
            return jsonRes({ ok: true, deleted: id });
          }
        }

        if (request.method === 'PATCH' && path === '/api/admin/settings') {
          const body = await readJsonBody(request);
          const stmts = [];
          for (const [k, v] of Object.entries(body || {})) {
            if (!ALLOWED_SETTINGS_KEYS.has(k)) continue;
            stmts.push({
              sql: `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
                    ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
              params: [k, JSON.stringify(v), now],
            });
          }
          await runBatchedWrites(db, stmts);
          const updated = await loadSettings(db, envDefaults);
          return jsonRes({ ok: true, settings: updated });
        }

        if (request.method === 'POST' && path === '/api/admin/credits') {
          const body = await readJsonBody(request);
          const balance = Number(body.balance);
          if (!Number.isFinite(balance) || balance < 0) {
            return jsonRes({ error: 'Valid non-negative balance is required.' }, 400);
          }
          const note = String(body.note || '').trim().slice(0, 120);
          const id = randomId('crd');
          await db.run(
            'INSERT INTO credit_snapshots (id, balance, note, recorded_at) VALUES (?, ?, ?, ?)',
            [id, balance, note, now],
          );

          const settings = await loadSettings(db, envDefaults);
          const members = await db.all('SELECT id, name, active, last_seen_at FROM members WHERE active = 1');
          const reconciliation = await computeCreditsReconciliation(db, members, settings);

          if (reconciliation.unattributedWarning) {
            const offlineStr = reconciliation.offlineDuringWindow.map((x) => x.name).join(', ') || 'none';
            await sendDedupedAlert({
              db,
              alertKey: `credits:unattributed:${id}`,
              kind: 'credits.unattributed',
              title: `[${settings.boardTitle}] 共享 AI Credits 对账异常`,
              message: `共享池减少 ${reconciliation.deltaCredits} Credits（约 $${reconciliation.expectedUsdFromDrop.toFixed(2)}），同窗口全员仅上报 $${reconciliation.reportedUsd.toFixed(2)}。期间离线成员：${offlineStr}`,
              settings,
              payload: { snapshotId: id, reconciliation },
              now,
              fetchFn,
            });
          }

          return jsonRes({ ok: true, id, balance, note, recordedAt: now, reconciliation }, 201);
        }

        const creditDeleteMatch = path.match(/^\/api\/admin\/credits\/([^/]+)$/);
        if (request.method === 'DELETE' && creditDeleteMatch) {
          const id = decodeURIComponent(creditDeleteMatch[1]);
          await db.run('DELETE FROM credit_snapshots WHERE id = ?', [id]);
          return jsonRes({ ok: true, deleted: id });
        }

        if (request.method === 'POST' && path === '/api/admin/webhook-test') {
          const settings = await loadSettings(db, envDefaults);
          const res = await dispatchWebhook({
            url: settings.webhookUrl,
            webhookType: settings.webhookType,
            title: `[${settings.boardTitle}] Webhook 测试通知`,
            message: 'agy-family 群告警通道配置成功！',
            payload: { kind: 'webhook.test' },
            fetchFn,
          });
          return jsonRes(res);
        }
      }

      return jsonRes({ error: 'Not found.' }, 404);
    } catch (err) {
      if (err instanceof HttpError) {
        return jsonRes({ error: err.message }, err.status);
      }
      return jsonRes({ error: err?.message || 'Internal server error.' }, 500);
    }
  };
}
