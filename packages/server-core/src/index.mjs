// Framework-free Web Standard Fetch API server shared across Cloudflare Workers (D1)
// and Docker / Node.js (built-in node:sqlite).

import { encodeInviteUri } from '../../core/src/invite.mjs';
import { estimateUsageUsd } from '../../core/src/pricing.mjs';
import { randomId, randomToken, sha256Hex, timingSafeEqualStr } from './crypto.mjs';
import { ensureSchema } from './schema.mjs';
import {
  buildBoardPayload,
  computeCreditsReconciliation,
  computeMemberCapsSnapshot,
  loadSettings,
  roundUsd,
} from './stats.mjs';
import { renderDashboardHtml } from './ui.mjs';
import { dispatchWebhook, sendDedupedAlert } from './webhooks.mjs';

const MAX_BUCKETS_PER_SYNC = 1000;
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

function jsonRes(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Key',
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
  if (text.length > maxBytes) throw new Error('Request payload too large.');
  if (!text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('Malformed JSON body.');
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
        return jsonRes({ ok: true, version: '0.1.0', runtime, time: now });
      }

      // Public Transparent Dashboard UI
      if (request.method === 'GET' && path === '/') {
        const settings = await loadSettings(db, envDefaults);
        return htmlRes(renderDashboardHtml({ boardTitle: settings.boardTitle }));
      }

      // Public Board JSON
      if (request.method === 'GET' && path === '/api/board') {
        const settings = await loadSettings(db, envDefaults);
        if (settings.boardViewKey) {
          const providedKey = url.searchParams.get('key') || request.headers.get('x-view-key') || '';
          const ok = await timingSafeEqualStr(providedKey, settings.boardViewKey);
          if (!ok) return jsonRes({ error: 'View key required.' }, 401);
        }
        const period = ['today', '7d', 'cycle', '30d'].includes(url.searchParams.get('period'))
          ? url.searchParams.get('period')
          : 'today';
        const board = await buildBoardPayload(db, { period, envDefaults, now });
        return jsonRes(board);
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
        let accepted = 0;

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

          // Server recomputes est_usd from trusted pricing table so clients cannot fake low $ values.
          const serverEstUsd = estimateUsageUsd({
            model,
            input: inputTokens,
            output: outputTokens,
            cacheRead: cacheReadTokens,
          });
          const estUsd = serverEstUsd > 0 ? serverEstUsd : Math.max(0, roundUsd(b.estUsd || 0));

          await db.run(
            `INSERT INTO usage_buckets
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
               updated_at = excluded.updated_at`,
            [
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
          );
          accepted += 1;
        }

        const clientKind = body.client?.kind === 'extension' ? 'extension' : 'cli';
        const clientVersion = String(body.client?.version || '').slice(0, 24);
        await db.run(
          'UPDATE members SET last_seen_at = ?, last_client_kind = ?, last_client_version = ? WHERE id = ?',
          [now, clientKind, clientVersion, member.id],
        );

        const settings = await loadSettings(db, envDefaults);
        const capSnap = await computeMemberCapsSnapshot(db, member, settings, now);

        // Fire deduped cap alerts when crossing warnPct (80%) or 100%
        if (capSnap.dailyStatus === 'over') {
          await sendDedupedAlert({
            db,
            alertKey: `cap:daily:${member.id}:${capSnap.dateKey}:over`,
            kind: 'cap.daily.over',
            title: `[${settings.boardTitle}] 日约定上限已超`,
            message: `${member.name} 今日已消耗 $${capSnap.dailyUsedUsd.toFixed(2)} / $${capSnap.dailyCapUsd.toFixed(2)} (${capSnap.dailyPct}%)`,
            settings,
            payload: { memberName: member.name, ...capSnap },
            now,
            fetchFn,
          });
        } else if (capSnap.dailyStatus === 'warn') {
          await sendDedupedAlert({
            db,
            alertKey: `cap:daily:${member.id}:${capSnap.dateKey}:warn`,
            kind: 'cap.daily.warn',
            title: `[${settings.boardTitle}] 日约定上限预警`,
            message: `${member.name} 今日已用 $${capSnap.dailyUsedUsd.toFixed(2)} / $${capSnap.dailyCapUsd.toFixed(2)} (${capSnap.dailyPct}%)`,
            settings,
            payload: { memberName: member.name, ...capSnap },
            now,
            fetchFn,
          });
        }

        if (capSnap.cycleStatus === 'over') {
          await sendDedupedAlert({
            db,
            alertKey: `cap:cycle:${member.id}:${capSnap.cycleKey}:over`,
            kind: 'cap.cycle.over',
            title: `[${settings.boardTitle}] 本周期约定上限已超`,
            message: `${member.name} 本周期已消耗 $${capSnap.cycleUsedUsd.toFixed(2)} / $${capSnap.cycleCapUsd.toFixed(2)} (${capSnap.cyclePct}%)`,
            settings,
            payload: { memberName: member.name, ...capSnap },
            now,
            fetchFn,
          });
        }

        const todayBoard = await buildBoardPayload(db, { period: 'today', envDefaults, now });

        return jsonRes({
          ok: true,
          acceptedBuckets: accepted,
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
            return jsonRes({ ok: true, id, name: nextName });
          }

          if (request.method === 'DELETE') {
            await db.run('DELETE FROM usage_buckets WHERE member_id = ?', [id]);
            await db.run('DELETE FROM members WHERE id = ?', [id]);
            return jsonRes({ ok: true, deleted: id });
          }
        }

        if (request.method === 'PATCH' && path === '/api/admin/settings') {
          const body = await readJsonBody(request);
          for (const [k, v] of Object.entries(body || {})) {
            if (!ALLOWED_SETTINGS_KEYS.has(k)) continue;
            await db.run(
              `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
               ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
              [k, JSON.stringify(v), now],
            );
          }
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
      return jsonRes({ error: err?.message || 'Internal server error.' }, 400);
    }
  };
}
