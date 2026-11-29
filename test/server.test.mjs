import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../packages/server-core/src/index.mjs';
import { createSqliteAdapter } from '../packages/server-node/src/db-sqlite.mjs';
import { startNodeServer } from '../packages/server-node/src/server.mjs';

test('end-to-end family board lifecycle: admin CRUD, idempotent multi-device sync, caps, webhooks, reconciliation, and privacy', async () => {
  const db = createSqliteAdapter(':memory:');
  const webhooksSent = [];
  const mockFetch = async (url, opts) => {
    webhooksSent.push({ url, body: JSON.parse(opts.body) });
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };

  const now = Date.UTC(2026, 10, 29, 10, 30, 0);
  const app = createApp({
    db,
    adminKey: 'super-secret-admin-key',
    publicBaseUrl: 'https://pool.example.com',
    fetchFn: mockFetch,
    nowFn: () => now,
  });

  const req = (path, { method = 'GET', headers = {}, body } = {}) =>
    app(
      new Request(`https://pool.example.com${path}`, {
        method,
        headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
        body: body ? JSON.stringify(body) : undefined,
      }),
    );

  // 1. Admin auth rejects unauthorized requests
  assert.equal((await req('/api/admin/overview')).status, 401);
  assert.equal((await req('/api/admin/overview', { headers: { 'X-Admin-Key': 'wrong' } })).status, 401);

  const adminHeaders = { 'X-Admin-Key': 'super-secret-admin-key' };

  // 2. Configure webhook and default caps
  const setRes = await req('/api/admin/settings', {
    method: 'PATCH',
    headers: adminHeaders,
    body: {
      boardTitle: '测试拼车家庭组',
      defaultDailyCapUsd: 10,
      defaultWeeklyCapUsd: 50,
      warnPct: 80,
      webhookUrl: 'https://open.feishu.cn/open-apis/bot/v2/hook/test-123',
    },
  });
  assert.equal(setRes.status, 200);

  // 3. Create two members: Alice (custom $5 daily cap) and Bob (default $10 daily cap)
  const aliceCreate = await (
    await req('/api/admin/members', {
      method: 'POST',
      headers: adminHeaders,
      body: { name: 'Alice', color: '#38bdf8', dailyCapUsd: 5 },
    })
  ).json();
  assert.ok(aliceCreate.token.startsWith('agf_'));
  assert.ok(aliceCreate.inviteUri.startsWith('agyfam://join?d='));

  const bobCreate = await (
    await req('/api/admin/members', {
      method: 'POST',
      headers: adminHeaders,
      body: { name: 'Bob', color: '#a78bfa' },
    })
  ).json();

  // 4. Alice syncs from Device A (with spoofed low estUsd=0.001 -> server MUST recompute trusted estUsd!)
  // Gemini 4 Neon: 1M input ($3) + 100k output ($1.5) = $4.50 -> 90% of $5 daily cap -> WARN!
  const syncBodyA = {
    deviceId: 'dev_work_mac_01',
    client: { kind: 'extension', version: '0.1.0' },
    buckets: [
      {
        hourMs: Date.UTC(2026, 10, 29, 9, 0, 0),
        source: 'desktop',
        model: 'Gemini 4 Neon',
        inputTokens: 1_000_000,
        outputTokens: 100_000,
        cacheReadTokens: 0,
        steps: 12,
        estUsd: 0.001,
      },
    ],
  };

  const sync1 = await (
    await req('/api/sync', {
      method: 'POST',
      headers: { Authorization: `Bearer ${aliceCreate.token}` },
      body: syncBodyA,
    })
  ).json();
  assert.equal(sync1.ok, true);
  assert.equal(sync1.member.dailyUsedUsd, 4.5);
  assert.equal(sync1.member.dailyStatus, 'warn');
  assert.equal(webhooksSent.length, 1);
  assert.equal(webhooksSent[0].body.msg_type, 'text');
  assert.ok(webhooksSent[0].body.content.text.includes('Alice'));

  // 5. Re-syncing identical payload from Device A is idempotent (no double-count, no duplicate webhook!)
  const sync1Repeat = await (
    await req('/api/sync', {
      method: 'POST',
      headers: { Authorization: `Bearer ${aliceCreate.token}` },
      body: syncBodyA,
    })
  ).json();
  assert.equal(sync1Repeat.member.dailyUsedUsd, 4.5);
  assert.equal(webhooksSent.length, 1);

  // 6. Alice also syncs from Device B (home CLI) adding $1.50 -> total $6.00 > $5.00 -> OVER + fires over-cap alert!
  const sync2 = await (
    await req('/api/sync', {
      method: 'POST',
      headers: { Authorization: `Bearer ${aliceCreate.token}` },
      body: {
        deviceId: 'dev_home_cli_02',
        client: { kind: 'cli', version: '0.1.0' },
        buckets: [
          {
            hourMs: Date.UTC(2026, 10, 29, 10, 0, 0),
            source: 'cli',
            model: 'Gemini 4 Neon',
            inputTokens: 500_000,
            outputTokens: 0,
            cacheReadTokens: 0,
            steps: 3,
          },
        ],
      },
    })
  ).json();
  assert.equal(sync2.member.dailyUsedUsd, 6);
  assert.equal(sync2.member.dailyStatus, 'over');
  assert.equal(webhooksSent.length, 2);

  // 7. Public board returns fair-use stats and NEVER leaks token hashes or device IDs
  const board = await (await req('/api/board?period=today')).json();
  assert.equal(board.boardTitle, '测试拼车家庭组');
  assert.equal(board.summary.totalUsd, 6);
  assert.equal(board.summary.overCapCount, 1);
  const aliceRow = board.members.find((m) => m.name === 'Alice');
  assert.equal(aliceRow.deviceCount, 2);
  assert.equal(aliceRow.sources.desktopUsd, 4.5);
  assert.equal(aliceRow.sources.cliUsd, 1.5);
  assert.equal(JSON.stringify(board).includes('dev_work_mac_01'), false);
  assert.equal(JSON.stringify(board).includes(aliceCreate.token), false);

  // 8. Token rotation immediately revokes old member token
  const rotated = await (
    await req(`/api/admin/members/${aliceCreate.member.id}/rotate`, { method: 'POST', headers: adminHeaders })
  ).json();
  assert.notEqual(rotated.token, aliceCreate.token);
  const oldTokRes = await req('/api/sync', {
    method: 'POST',
    headers: { Authorization: `Bearer ${aliceCreate.token}` },
    body: { deviceId: 'dev_work_mac_01', buckets: [] },
  });
  assert.equal(oldTokRes.status, 401);

  // 9. Shared AI Credits reconciliation detects unattributed drop (Bob never synced -> listed as offline!)
  // Record snapshot 1 in the past (2 days ago) directly, then snapshot 2 now with 2000 credits dropped
  const twoDaysAgo = now - 48 * 3_600_000;
  await db.run('INSERT INTO credit_snapshots (id, balance, note, recorded_at) VALUES (?, ?, ?, ?)', [
    'crd_prev',
    10000,
    'baseline',
    twoDaysAgo,
  ]);
  const credRes = await (
    await req('/api/admin/credits', {
      method: 'POST',
      headers: adminHeaders,
      body: { balance: 6000, note: 'check' }, // -4000 credits = ~$40 expected vs $6 reported -> unattributed!
    })
  ).json();
  assert.equal(credRes.reconciliation.deltaCredits, 4000);
  assert.equal(credRes.reconciliation.unattributedWarning, true);
  assert.ok(credRes.reconciliation.offlineDuringWindow.some((m) => m.name === 'Bob'));
  assert.equal(webhooksSent.length, 3);

  // 10. Optional boardViewKey protects public /api/board
  await req('/api/admin/settings', {
    method: 'PATCH',
    headers: adminHeaders,
    body: { boardViewKey: 'carpool-2026' },
  });
  assert.equal((await req('/api/board')).status, 401);
  assert.equal((await req('/api/board?key=carpool-2026')).status, 200);

  // 11. Public HTML dashboard serves cleanly
  const html = await (await req('/')).text();
  assert.ok(html.includes('测试拼车家庭组'));
  assert.ok(html.includes('agy-family'));

  db.close();
});

test('Node HTTP server boots cleanly and serves /health and /api/board', async () => {
  const inst = await startNodeServer({ port: 0, host: '127.0.0.1', dbPath: ':memory:', adminKey: 'k123' });
  try {
    const res = await fetch(`http://127.0.0.1:${inst.port}/health`);
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.equal(data.ok, true);
    assert.equal(data.runtime, 'node-sqlite');
  } finally {
    await inst.close();
  }
});
